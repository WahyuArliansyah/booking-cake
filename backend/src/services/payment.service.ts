import crypto from "node:crypto";
import { supabaseAdmin } from "../config/supabase";
import { AppError } from "../utils/app-error";

export type PaymentType = "dp" | "final";
export type PaymentMethod = "bank" | "va" | "cash";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

export interface PaymentRow {
  id: string;
  order_id: string;
  payment_type: PaymentType;
  payment_method: PaymentMethod;
  amount: number;
  payment_status: PaymentStatus;
  reference_number: string | null;
  verified_by: string | null;
  paid_at: string | null;
  created_at: string;
}

/**
 * Menghasilkan nomor referensi unik untuk transaksi simulasi atau tunai
 * guna menjaga idempotensi dan pelacakan (PRD §7.3 & §15 No. 8).
 */
export function generatePaymentReference(method: PaymentMethod): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();

  if (method === "bank") return `SIM-BCA-${y}${m}${d}-${suffix}`;
  if (method === "va") return `SIM-VA-${y}${m}${d}-${suffix}`;
  return `CASH-${y}${m}${d}-${suffix}`;
}

/**
 * Menghasilkan nomor Virtual Account dummy (16 digit) berbasis hash order ID
 * agar konsisten untuk pesanan yang sama dan jelas bersifat simulasi.
 */
export function generateDummyVaNumber(orderId: string): string {
  const digest = crypto.createHash("sha256").update(orderId).digest("hex");
  const numericTail = BigInt("0x" + digest.slice(0, 12))
    .toString()
    .slice(0, 12)
    .padStart(12, "0");
  return `8808${numericTail}`;
}

/**
 * Instruksi pembayaran simulasi (data dummy sesuai PRD §7.2 & §7.3).
 * Tidak terhubung ke rekening bank atau payment gateway nyata.
 */
export function buildSimulationInstructions(params: {
  method: PaymentMethod;
  orderId: string;
  orderNumber: string;
  amount: number;
  referenceNumber: string | null;
  bankName?: string;
  accountNumber?: string;
  accountHolder?: string;
  storeName?: string;
}) {
  const bankName = params.bankName || "Bank BCA";
  const accountNumber = params.accountNumber || "8810-0012-3456";
  const accountHolder =
    params.accountHolder || "Booking Cake Patisserie (Simulasi)";
  const storeName = params.storeName || "Booking Cake";

  if (params.method === "bank") {
    return {
      is_simulation: true,
      label: `Transfer ${bankName}`,
      bank_name: bankName,
      account_number: accountNumber,
      account_holder: accountHolder,
      amount: params.amount,
      reference_number: params.referenceNumber,
      steps: [
        "Ini adalah instruksi pembayaran SIMULASI untuk keperluan demonstrasi.",
        `Transfer nominal tepat sebesar Rp${params.amount.toLocaleString("id-ID")} ke rekening ${accountNumber}.`,
        `Cantumkan nomor pesanan ${params.orderNumber} pada berita transfer simulasi.`,
        "Klik tombol 'Pembayaran Berhasil' setelah selesai.",
      ],
    };
  }

  if (params.method === "va") {
    const vaNumber = generateDummyVaNumber(params.orderId);
    return {
      is_simulation: true,
      label: "Virtual Account",
      channel_name: `${storeName} Virtual Account`,
      va_number: vaNumber,
      amount: params.amount,
      reference_number: params.referenceNumber,
      steps: [
        "Ini adalah nomor Virtual Account SIMULASI (bukan VA perbankan nyata).",
        `Salin nomor VA simulasi ${vaNumber} dengan tagihan Rp${params.amount.toLocaleString("id-ID")}.`,
        "Klik tombol 'Simulasikan Pembayaran Berhasil' untuk menandai pembayaran tercatat.",
      ],
    };
  }

  return {
    is_simulation: false,
    label: "Tunai di Toko",
    amount: params.amount,
    reference_number: params.referenceNumber,
    steps: [
      `Datang ke kasir toko dengan menyebutkan nomor pesanan ${params.orderNumber}.`,
      `Serahkan pembayaran tunai sebesar Rp${params.amount.toLocaleString("id-ID")}.`,
      "Pembayaran baru dianggap diterima setelah Kasir mengonfirmasi penerimaan uang tunai.",
    ],
  };
}

/**
 * Menghitung ringkasan status pembayaran terpisah dari status pesanan (PRD §7.5).
 */
export function summarizeOrderPayments(params: {
  totalAmount: number;
  dpAmount: number;
  remainingAmount: number;
  payments: PaymentRow[];
}) {
  const paidPayments = params.payments.filter((p) => p.payment_status === "paid");
  const totalPaid = paidPayments.reduce((sum, p) => sum + Number(p.amount), 0);
  const dpPaid = paidPayments.some((p) => p.payment_type === "dp");
  const finalPaid = paidPayments.some((p) => p.payment_type === "final");
  const hasRefunded = params.payments.some((p) => p.payment_status === "refunded");
  const hasPending = params.payments.some((p) => p.payment_status === "pending");
  const hasFailed = params.payments.some((p) => p.payment_status === "failed");

  let aggregateStatus:
    | "unpaid"
    | "pending"
    | "partially_paid"
    | "paid"
    | "failed"
    | "refunded"
    | "partially_refunded" = "unpaid";

  if (hasRefunded && totalPaid === 0) {
    aggregateStatus = "refunded";
  } else if (hasRefunded && totalPaid > 0) {
    aggregateStatus = "partially_refunded";
  } else if (params.totalAmount > 0 && (totalPaid >= params.totalAmount || (dpPaid && finalPaid))) {
    aggregateStatus = "paid";
  } else if (dpPaid || totalPaid > 0) {
    aggregateStatus = "partially_paid";
  } else if (hasPending) {
    aggregateStatus = "pending";
  } else if (hasFailed) {
    aggregateStatus = "failed";
  }

  return {
    aggregate_payment_status: aggregateStatus,
    total_amount: Number(params.totalAmount),
    dp_amount: Number(params.dpAmount),
    remaining_amount: Number(params.remainingAmount),
    total_paid: totalPaid,
    outstanding_amount: Math.max(0, Number(params.totalAmount) - totalPaid),
    dp_paid: dpPaid,
    final_paid: finalPaid,
  };
}

/** Mengambil seluruh record pembayaran untuk 1 order dari database. */
export async function listPaymentsByOrder(orderId: string): Promise<PaymentRow[]> {
  const { data, error } = await supabaseAdmin
    .from("payments")
    .select(
      "id, order_id, payment_type, payment_method, amount, payment_status, reference_number, verified_by, paid_at, created_at"
    )
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new AppError(500, "Gagal memuat riwayat pembayaran pesanan.");
  }

  return (data ?? []) as PaymentRow[];
}
