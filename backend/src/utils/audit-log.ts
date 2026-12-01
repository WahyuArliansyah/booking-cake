import { supabaseAdmin } from "../config/supabase";

export interface AuditLogInput {
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}

/**
 * Mencatat aktivitas penting (terutama aksi Owner/Cashier) ke tabel `audit_logs`
 * sesuai PRD §4.3 & §13.12. Pastikan metadata TIDAK berisi password atau token.
 */
export async function recordAuditLog({
  actorId,
  action,
  entityType,
  entityId,
  metadata = {},
}: AuditLogInput): Promise<void> {
  const { error } = await supabaseAdmin.from("audit_logs").insert({
    actor_id: actorId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    metadata,
  });

  if (error) {
    console.error("Gagal mencatat audit log:", error.message);
  }
}
