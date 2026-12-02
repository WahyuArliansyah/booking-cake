// =============================================================
// KAPASITAS PRODUKSI (OWNER) — PRD §10.3 & §13.6
// Backend: /api/production-slots
// - GET    /manage   → list slot
// - POST   /         → create
// - PATCH  /:id      → update / toggle available
// ⚠️ Tidak ada DELETE di backend → UI hanya toggle nonaktif.
// =============================================================

import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type FormEvent,
} from "react";
import { toApiError } from "../../api/api-client";
import {
    createSlotApi,
    getManageSlotsApi,
    updateSlotApi,
} from "../../api/production-slot-api";
import { AlertIcon, CheckCircleIcon } from "../../components/Icons";
import type { ProductionSlot } from "../../types/production-slot";

// ---------- Utilities ----------
const ymd = (d: Date): string => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
};

const fromYmd = (s: string): Date => {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
};

const addDays = (d: Date, n: number): Date => {
    const next = new Date(d);
    next.setDate(next.getDate() + n);
    return next;
};

const formatLongDate = (s: string): string =>
    fromYmd(s).toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
    });

/** "08:00:00" → "08:00" untuk display & <input type=time> */
const hhmm = (t: string): string => t.slice(0, 5);

/** "08:00" → "08:00" (biarkan backend normalize ke :00) */
const ensureHHMM = (t: string): string => t.slice(0, 5);

// ---------- Icons ----------
function PlusIcon({ className = "h-4 w-4" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className={className} aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
        </svg>
    );
}
function ChevronLeft({ className = "h-4 w-4" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
        </svg>
    );
}
function ChevronRight({ className = "h-4 w-4" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
            <path d="m9 18 6-6-6-6" />
        </svg>
    );
}
function PencilIcon({ className = "h-4 w-4" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
    );
}
function PowerIcon({ className = "h-4 w-4" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
            <path d="M12 2v10" />
            <path d="M18.4 6.6a9 9 0 1 1-12.77.04" />
        </svg>
    );
}
function ClockIcon({ className = "h-4 w-4" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
        </svg>
    );
}
function CalendarIcon({ className = "h-4 w-4" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M3 10h18M8 3v4M16 3v4" />
        </svg>
    );
}

// ---------- Usage helpers ----------
const USAGE_HIGH_RATIO = 0.8;

type UsageState = "off" | "full" | "high" | "ok" | "empty";

function getUsageState(slot: ProductionSlot): UsageState {
    if (!slot.is_available) return "off";
    if (slot.capacity <= 0) return "empty";
    if (slot.reserved_capacity >= slot.capacity) return "full";
    if (slot.reserved_capacity / slot.capacity >= USAGE_HIGH_RATIO) return "high";
    if (slot.reserved_capacity === 0) return "empty";
    return "ok";
}

export default function ProductionCapacityPage() {
    // ---- data ----
    const [slots, setSlots] = useState<ProductionSlot[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    // ---- filter tanggal ----
    const [selectedDate, setSelectedDate] = useState<string>(ymd(new Date()));

    // ---- feedback ----
    const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

    // ---- modal form ----
    const formDialogRef = useRef<HTMLDialogElement>(null);
    const capacityInputRef = useRef<HTMLInputElement>(null);
    const [editingSlot, setEditingSlot] = useState<ProductionSlot | null>(null);
    const [formDate, setFormDate] = useState("");
    const [formStart, setFormStart] = useState("08:00");
    const [formEnd, setFormEnd] = useState("10:00");
    const [formCapacity, setFormCapacity] = useState<number>(20);
    const [formAvailable, setFormAvailable] = useState(true);
    const [formErrors, setFormErrors] = useState<{
        date?: string;
        time?: string;
        capacity?: string;
    }>({});
    const [formSubmitError, setFormSubmitError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // ---- konfirmasi nonaktif ----
    const confirmRef = useRef<HTMLDialogElement>(null);
    const [confirmTarget, setConfirmTarget] = useState<ProductionSlot | null>(null);

    // ---- toggling ----
    const [togglingId, setTogglingId] = useState<string | null>(null);

    // ---------- load ----------
    const loadSlots = useCallback(async (date: string) => {
        try {
            const { data } = await getManageSlotsApi({ date });
            setSlots(data.data ?? []);
            setLoadError(null);
        } catch (error) {
            setLoadError(toApiError(error).message);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        setIsLoading(true);
        void loadSlots(selectedDate);
    }, [selectedDate, loadSlots]);

    const retryLoad = () => {
        setIsLoading(true);
        setLoadError(null);
        void loadSlots(selectedDate);
    };

    // ---------- derived ----------
    const summary = useMemo(() => {
        const totalCapacity = slots.reduce((s, r) => s + r.capacity, 0);
        const totalReserved = slots.reduce((s, r) => s + r.reserved_capacity, 0);
        const activeSlots = slots.filter((r) => r.is_available).length;
        return {
            totalCapacity,
            totalReserved,
            totalAvailable: Math.max(0, totalCapacity - totalReserved),
            activeSlots,
            totalSlots: slots.length,
        };
    }, [slots]);

    // ---------- navigasi ----------
    const goPrevDay = () => setSelectedDate(ymd(addDays(fromYmd(selectedDate), -1)));
    const goNextDay = () => setSelectedDate(ymd(addDays(fromYmd(selectedDate), 1)));
    const goToday = () => setSelectedDate(ymd(new Date()));

    // ---------- modal ----------
    const openCreateModal = () => {
        setEditingSlot(null);
        setFormDate(selectedDate);
        setFormStart("08:00");
        setFormEnd("10:00");
        setFormCapacity(20);
        setFormAvailable(true);
        setFormErrors({});
        setFormSubmitError(null);
        formDialogRef.current?.showModal();
        setTimeout(() => capacityInputRef.current?.focus(), 50);
    };

    const openEditModal = (slot: ProductionSlot) => {
        setEditingSlot(slot);
        setFormDate(slot.slot_date);
        setFormStart(hhmm(slot.start_time));
        setFormEnd(hhmm(slot.end_time));
        setFormCapacity(slot.capacity);
        setFormAvailable(slot.is_available);
        setFormErrors({});
        setFormSubmitError(null);
        formDialogRef.current?.showModal();
    };

    const closeFormModal = () => {
        if (isSubmitting) return;
        formDialogRef.current?.close();
    };

    const validateForm = (): boolean => {
        const errors: { date?: string; time?: string; capacity?: string } = {};

        if (!formDate) errors.date = "Tanggal wajib diisi.";
        if (!formStart) errors.time = "Jam mulai wajib diisi.";
        else if (!formEnd) errors.time = "Jam selesai wajib diisi.";
        else if (formStart >= formEnd) errors.time = "Jam selesai harus lebih dari jam mulai.";

        if (!Number.isFinite(formCapacity) || formCapacity < 0) {
            errors.capacity = "Kapasitas tidak boleh negatif.";
        } else if (!Number.isInteger(formCapacity)) {
            errors.capacity = "Kapasitas harus bilangan bulat.";
        } else if (editingSlot && formCapacity < editingSlot.reserved_capacity) {
            errors.capacity = `Kapasitas minimal ${editingSlot.reserved_capacity} (sudah direservasi).`;
        }

        setFormErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;
        if (!validateForm()) return;

        setIsSubmitting(true);
        setFormSubmitError(null);
        try {
            if (editingSlot) {
                const { data } = await updateSlotApi(editingSlot.id, {
                    slot_date: formDate,
                    start_time: ensureHHMM(formStart),
                    end_time: ensureHHMM(formEnd),
                    capacity: formCapacity,
                    is_available: formAvailable,
                });
                const updated = data.data;
                setFeedbackMessage(
                    `Slot ${hhmm(updated.start_time)}–${hhmm(updated.end_time)} berhasil diperbarui.`
                );
                // Jika tanggal berubah, reload list tanggal aktif
                if (updated.slot_date === selectedDate) {
                    setSlots((prev) =>
                        prev.map((s) => (s.id === updated.id ? updated : s))
                    );
                } else {
                    void loadSlots(selectedDate);
                }
            } else {
                const { data } = await createSlotApi({
                    slot_date: formDate,
                    start_time: ensureHHMM(formStart),
                    end_time: ensureHHMM(formEnd),
                    capacity: formCapacity,
                    is_available: formAvailable,
                });
                const created = data.data;
                setFeedbackMessage(
                    `Slot ${hhmm(created.start_time)}–${hhmm(created.end_time)} berhasil ditambahkan.`
                );
                if (created.slot_date === selectedDate) {
                    setSlots((prev) =>
                        [...prev, created].sort((a, b) =>
                            a.start_time.localeCompare(b.start_time)
                        )
                    );
                } else {
                    void loadSlots(selectedDate);
                }
            }
            formDialogRef.current?.close();
        } catch (error) {
            const { message, fields } = toApiError(error);
            // Backend error untuk overlap → 409. Tampilkan sebagai submit error
            setFormErrors((prev) => ({
                ...prev,
                time: fields?.start_time || fields?.end_time || prev.time,
                capacity: fields?.capacity || prev.capacity,
                date: fields?.slot_date || prev.date,
            }));
            setFormSubmitError(message);
        } finally {
            setIsSubmitting(false);
        }
    };

    // ---------- toggle available ----------
    const requestToggle = (slot: ProductionSlot) => {
        if (togglingId) return;
        if (slot.is_available) {
            // Nonaktifkan → konfirmasi
            setConfirmTarget(slot);
            confirmRef.current?.showModal();
            return;
        }
        void doToggle(slot);
    };

    const doToggle = async (slot: ProductionSlot) => {
        if (togglingId) return;
        setTogglingId(slot.id);
        setFeedbackMessage(null);
        setLoadError(null);
        try {
            const { data } = await updateSlotApi(slot.id, {
                is_available: !slot.is_available,
            });
            const updated = data.data;
            setSlots((prev) => prev.map((s) => (s.id === slot.id ? updated : s)));
            setFeedbackMessage(
                `Slot ${hhmm(slot.start_time)}–${hhmm(slot.end_time)} ${slot.is_available ? "dinonaktifkan" : "diaktifkan"
                }.`
            );
        } catch (error) {
            setLoadError(toApiError(error).message);
        } finally {
            setTogglingId(null);
            confirmRef.current?.close();
            setConfirmTarget(null);
        }
    };

    // ---------- render ----------
    return (
        <section className="space-y-6">
            {/* HEADER */}
            <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-medium">
                        <span className="inline-flex items-center rounded-full bg-gold/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-mocha">
                            Operasional
                        </span>
                        <span className="text-warm-gray">·</span>
                        <span className="text-warm-gray-dark">Kapasitas Produksi</span>
                    </div>
                    <h1 className="mt-3 text-[28px] font-bold leading-tight tracking-tight text-espresso sm:text-[32px]">
                        Kapasitas Produksi
                    </h1>
                    <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-warm-gray-dark">
                        Atur slot dan kapasitas produksi per tanggal untuk menerima Pre-order
                        dan Custom Cake.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={openCreateModal}
                    className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-mocha px-5 py-2.5 text-sm font-semibold text-ivory shadow-sm transition-all hover:bg-mocha-dark hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/30 active:scale-[0.98]"
                >
                    <PlusIcon className="h-4 w-4" />
                    Tambah Slot
                </button>
            </header>

            {/* FEEDBACK */}
            {feedbackMessage && (
                <div role="status" aria-live="polite" className="flex items-center justify-between gap-3 rounded-xl border border-success/25 bg-success/[0.06] px-4 py-2.5 text-sm text-espresso">
                    <div className="flex items-center gap-2.5">
                        <CheckCircleIcon className="h-4 w-4 shrink-0 text-success" />
                        <span>{feedbackMessage}</span>
                    </div>
                    <button type="button" onClick={() => setFeedbackMessage(null)} className="cursor-pointer rounded-md px-2 py-1 text-xs font-semibold text-warm-gray-dark hover:bg-white/70 hover:text-espresso">
                        Tutup
                    </button>
                </div>
            )}

            {loadError && (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error/25 bg-error/[0.05] px-4 py-2.5 text-sm text-espresso">
                    <div className="flex items-center gap-2.5">
                        <AlertIcon className="h-4 w-4 shrink-0 text-error" />
                        <span>{loadError}</span>
                    </div>
                    <button type="button" onClick={retryLoad} className="cursor-pointer rounded-lg border border-error/30 bg-white px-3 py-1.5 text-xs font-semibold text-error hover:bg-error/10">
                        Coba Lagi
                    </button>
                </div>
            )}

            {/* DATE NAVIGATOR */}
            <div className="flex flex-col gap-3 rounded-2xl border border-beige/80 bg-white px-5 py-3.5 shadow-[0_1px_2px_rgba(48,37,31,0.04)] sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={goPrevDay} aria-label="Hari sebelumnya" className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-beige bg-white text-warm-gray-dark hover:bg-ivory hover:text-espresso">
                        <ChevronLeft className="h-4 w-4" />
                    </button>

                    <div className="flex items-center gap-2 rounded-lg border border-beige bg-white py-1.5 pl-3 pr-2">
                        <CalendarIcon className="h-4 w-4 text-mocha" />
                        <div className="flex flex-col">
                            <span className="text-[10px] font-medium uppercase tracking-[0.06em] text-warm-gray">Tanggal</span>
                            <span className="text-sm font-semibold text-espresso">{formatLongDate(selectedDate)}</span>
                        </div>
                        <input
                            type="date"
                            value={selectedDate}
                            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                            aria-label="Pilih tanggal"
                            className="ml-1 cursor-pointer rounded-md border border-transparent bg-ivory/60 px-2 py-1 text-xs font-medium text-espresso outline-none hover:bg-ivory focus:border-mocha focus:ring-2 focus:ring-gold/30"
                        />
                    </div>

                    <button type="button" onClick={goNextDay} aria-label="Hari berikutnya" className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-beige bg-white text-warm-gray-dark hover:bg-ivory hover:text-espresso">
                        <ChevronRight className="h-4 w-4" />
                    </button>
                </div>

                <button type="button" onClick={goToday} className="cursor-pointer self-start rounded-lg border border-beige bg-white px-3 py-1.5 text-xs font-semibold text-espresso hover:bg-ivory sm:self-auto">
                    Hari Ini
                </button>
            </div>

            {/* SUMMARY */}
            {!isLoading && slots.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <SummaryCard label="Total Kapasitas" value={summary.totalCapacity} tone="neutral" />
                    <SummaryCard label="Terpakai" value={summary.totalReserved} tone={summary.totalReserved >= summary.totalCapacity ? "danger" : "warning"} />
                    <SummaryCard label="Tersedia" value={summary.totalAvailable} tone={summary.totalAvailable > 0 ? "success" : "danger"} />
                    <SummaryCard label="Slot Aktif" value={`${summary.activeSlots}/${summary.totalSlots}`} tone="info" />
                </div>
            )}

            {/* CONTENT */}
            <div className="overflow-hidden rounded-2xl border border-beige/80 bg-white shadow-[0_1px_2px_rgba(48,37,31,0.04)]">
                <div className="border-b border-beige/70 bg-ivory/40 px-5 py-3 sm:px-6">
                    <h2 className="text-sm font-semibold text-espresso">Slot Produksi</h2>
                    <p className="mt-0.5 text-xs text-warm-gray-dark">Daftar slot pada tanggal terpilih.</p>
                </div>

                {isLoading ? (
                    <div className="space-y-2.5 p-5 sm:p-6" role="status" aria-label="Memuat slot produksi">
                        {[1, 2, 3].map((row) => (
                            <div key={row} className="h-24 animate-pulse rounded-xl bg-ivory/70" />
                        ))}
                    </div>
                ) : slots.length === 0 ? (
                    <div className="px-6 py-16 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ivory text-mocha/60">
                            <ClockIcon className="h-5 w-5" />
                        </div>
                        <p className="mt-4 text-base font-semibold text-espresso">Belum ada slot untuk tanggal ini</p>
                        <p className="mx-auto mt-1 max-w-sm text-sm text-warm-gray-dark">
                            Tambahkan slot produksi agar customer dapat melakukan Pre-order atau Custom Cake pada tanggal ini.
                        </p>
                        <button type="button" onClick={openCreateModal} className="mt-5 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-mocha px-4 py-2 text-sm font-semibold text-ivory hover:bg-mocha-dark">
                            <PlusIcon className="h-4 w-4" />
                            Tambah Slot Pertama
                        </button>
                    </div>
                ) : (
                    <>
                        <ul className="divide-y divide-beige/60">
                            {slots.map((slot) => (
                                <SlotRow
                                    key={slot.id}
                                    slot={slot}
                                    isBusy={togglingId === slot.id}
                                    onEdit={() => openEditModal(slot)}
                                    onToggle={() => requestToggle(slot)}
                                />
                            ))}
                        </ul>
                        <div className="border-t border-beige/70 bg-ivory/30 px-5 py-3 text-xs text-warm-gray-dark sm:px-6">
                            {slots.length} slot · total kapasitas {summary.totalCapacity} pcs
                        </div>
                    </>
                )}
            </div>

            {/* FORM DIALOG */}
            <dialog
                ref={formDialogRef}
                aria-labelledby="production-dialog-title"
                onCancel={(e) => { if (isSubmitting) e.preventDefault(); }}
                className="m-auto w-[min(100%-2rem,32rem)] rounded-2xl border border-beige bg-white p-0 text-espresso shadow-2xl backdrop:bg-espresso/40 backdrop:backdrop-blur-sm"
            >
                <div className="flex items-start justify-between gap-4 border-b border-beige/70 px-6 pb-4 pt-5">
                    <div>
                        <h2 id="production-dialog-title" className="text-lg font-bold text-espresso">
                            {editingSlot ? "Edit Slot Produksi" : "Tambah Slot Produksi"}
                        </h2>
                        <p className="mt-0.5 text-xs text-warm-gray-dark">
                            {editingSlot
                                ? "Perbarui kapasitas atau waktu slot."
                                : "Buat slot baru untuk menerima Pre-order dan Custom Cake."}
                        </p>
                    </div>
                    <button type="button" onClick={closeFormModal} disabled={isSubmitting} aria-label="Tutup dialog" className="-mr-2 -mt-1 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-warm-gray hover:bg-ivory hover:text-espresso disabled:opacity-40">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true">
                            <path d="M6 6l12 12M18 6L6 18" />
                        </svg>
                    </button>
                </div>

                <form onSubmit={handleSubmit} noValidate className="space-y-4 px-6 py-5">
                    {formSubmitError && (
                        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-error/30 bg-error/[0.06] px-4 py-3 text-sm text-espresso">
                            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-error" />
                            <span>{formSubmitError}</span>
                        </div>
                    )}

                    {/* Tanggal */}
                    <div>
                        <label htmlFor="slot-date" className="mb-1.5 block text-sm font-medium text-espresso">
                            Tanggal
                        </label>
                        <input
                            id="slot-date"
                            type="date"
                            value={formDate}
                            onChange={(e) => {
                                setFormDate(e.target.value);
                                if (formErrors.date) setFormErrors((p) => ({ ...p, date: undefined }));
                            }}
                            disabled={isSubmitting}
                            aria-invalid={formErrors.date ? true : undefined}
                            className={`w-full rounded-xl border bg-ivory/40 px-4 py-2.5 text-sm text-espresso outline-none transition ${formErrors.date ? "border-error focus:ring-4 focus:ring-error/15" : "border-beige hover:border-gold/70 focus:border-mocha focus:ring-4 focus:ring-gold/20"}`}
                        />
                        {formErrors.date && (
                            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-error">
                                <AlertIcon className="h-3.5 w-3.5 shrink-0" />{formErrors.date}
                            </p>
                        )}
                    </div>

                    {/* Jam mulai & selesai */}
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label htmlFor="slot-start" className="mb-1.5 block text-sm font-medium text-espresso">
                                Jam Mulai
                            </label>
                            <input
                                id="slot-start"
                                type="time"
                                value={formStart}
                                onChange={(e) => {
                                    setFormStart(e.target.value);
                                    if (formErrors.time) setFormErrors((p) => ({ ...p, time: undefined }));
                                }}
                                disabled={isSubmitting}
                                aria-invalid={formErrors.time ? true : undefined}
                                className={`w-full rounded-xl border bg-ivory/40 px-4 py-2.5 text-sm text-espresso outline-none transition ${formErrors.time ? "border-error focus:ring-4 focus:ring-error/15" : "border-beige hover:border-gold/70 focus:border-mocha focus:ring-4 focus:ring-gold/20"}`}
                            />
                        </div>
                        <div>
                            <label htmlFor="slot-end" className="mb-1.5 block text-sm font-medium text-espresso">
                                Jam Selesai
                            </label>
                            <input
                                id="slot-end"
                                type="time"
                                value={formEnd}
                                onChange={(e) => {
                                    setFormEnd(e.target.value);
                                    if (formErrors.time) setFormErrors((p) => ({ ...p, time: undefined }));
                                }}
                                disabled={isSubmitting}
                                aria-invalid={formErrors.time ? true : undefined}
                                className={`w-full rounded-xl border bg-ivory/40 px-4 py-2.5 text-sm text-espresso outline-none transition ${formErrors.time ? "border-error focus:ring-4 focus:ring-error/15" : "border-beige hover:border-gold/70 focus:border-mocha focus:ring-4 focus:ring-gold/20"}`}
                            />
                        </div>
                    </div>
                    {formErrors.time && (
                        <p className="-mt-2 flex items-center gap-1.5 text-xs text-error">
                            <AlertIcon className="h-3.5 w-3.5 shrink-0" />{formErrors.time}
                        </p>
                    )}

                    {/* Kapasitas */}
                    <div>
                        <label htmlFor="slot-capacity" className="mb-1.5 block text-sm font-medium text-espresso">
                            Kapasitas
                        </label>
                        <input
                            id="slot-capacity"
                            ref={capacityInputRef}
                            type="number"
                            min={0}
                            step={1}
                            value={Number.isFinite(formCapacity) ? formCapacity : ""}
                            onChange={(e) => {
                                const v = e.target.value === "" ? 0 : Number(e.target.value);
                                setFormCapacity(v);
                                if (formErrors.capacity) setFormErrors((p) => ({ ...p, capacity: undefined }));
                            }}
                            disabled={isSubmitting}
                            aria-invalid={formErrors.capacity ? true : undefined}
                            className={`w-full rounded-xl border bg-ivory/40 px-4 py-2.5 text-sm text-espresso outline-none transition ${formErrors.capacity ? "border-error focus:ring-4 focus:ring-error/15" : "border-beige hover:border-gold/70 focus:border-mocha focus:ring-4 focus:ring-gold/20"}`}
                        />
                        {editingSlot && (
                            <p className="mt-1.5 text-xs text-warm-gray-dark">
                                Sudah direservasi: <span className="font-semibold text-espresso">{editingSlot.reserved_capacity}</span> pcs
                            </p>
                        )}
                        {formErrors.capacity && (
                            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-error">
                                <AlertIcon className="h-3.5 w-3.5 shrink-0" />{formErrors.capacity}
                            </p>
                        )}
                    </div>

                    {/* Toggle available */}
                    <div className="flex items-start justify-between gap-4 rounded-xl border border-beige/70 bg-ivory/40 px-4 py-3">
                        <div>
                            <label htmlFor="slot-available" className="cursor-pointer text-sm font-medium text-espresso">
                                Slot aktif
                            </label>
                            <p className="mt-0.5 text-xs text-warm-gray-dark">
                                Slot aktif dapat dipilih customer saat Pre-order.
                            </p>
                        </div>
                        <button
                            type="button"
                            role="switch"
                            id="slot-available"
                            aria-checked={formAvailable}
                            onClick={() => setFormAvailable((v) => !v)}
                            disabled={isSubmitting}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/30 disabled:opacity-50 ${formAvailable ? "bg-mocha" : "bg-beige"}`}
                        >
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${formAvailable ? "translate-x-6" : "translate-x-1"}`} />
                        </button>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-end gap-2.5 border-t border-beige/70 pt-4">
                        <button type="button" onClick={closeFormModal} disabled={isSubmitting} className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-beige bg-white px-4 py-2 text-sm font-semibold text-espresso transition-colors hover:bg-ivory disabled:opacity-50">
                            Batal
                        </button>
                        <button type="submit" disabled={isSubmitting} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-mocha px-5 py-2 text-sm font-semibold text-ivory transition-colors hover:bg-mocha-dark disabled:cursor-not-allowed disabled:opacity-60">
                            {isSubmitting ? "Menyimpan…" : editingSlot ? "Simpan Perubahan" : "Simpan"}
                        </button>
                    </div>
                </form>
            </dialog>

            {/* CONFIRM DIALOG (nonaktifkan) */}
            <dialog
                ref={confirmRef}
                aria-labelledby="confirm-toggle-title"
                onCancel={() => setConfirmTarget(null)}
                className="m-auto w-[min(100%-2rem,26rem)] rounded-2xl border border-beige bg-white p-0 text-espresso shadow-2xl backdrop:bg-espresso/40 backdrop:backdrop-blur-sm"
            >
                <div className="px-6 pb-4 pt-5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-warning/15 text-warning">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
                            <path d="M12 9v4M12 17h.01" />
                            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                        </svg>
                    </div>
                    <h2 id="confirm-toggle-title" className="mt-3 text-base font-bold text-espresso">
                        Nonaktifkan slot?
                    </h2>
                    <p className="mt-1 text-sm text-warm-gray-dark">
                        Slot{" "}
                        <span className="font-semibold text-espresso">
                            {confirmTarget ? `${hhmm(confirmTarget.start_time)}–${hhmm(confirmTarget.end_time)}` : ""}
                        </span>{" "}
                        tidak akan bisa dipilih customer. Reservasi yang sudah ada tetap aman.
                    </p>
                </div>
                <div className="flex items-center justify-end gap-2.5 border-t border-beige/70 px-6 py-4">
                    <button type="button" onClick={() => { setConfirmTarget(null); confirmRef.current?.close(); }} disabled={togglingId !== null} className="inline-flex min-h-10 cursor-pointer items-center rounded-xl border border-beige bg-white px-4 py-2 text-sm font-semibold text-espresso hover:bg-ivory disabled:opacity-50">
                        Batal
                    </button>
                    <button type="button" onClick={() => confirmTarget && void doToggle(confirmTarget)} disabled={togglingId !== null} className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-error px-4 py-2 text-sm font-semibold text-white hover:bg-error/90 disabled:cursor-not-allowed disabled:opacity-60">
                        {togglingId !== null ? "Memproses…" : "Ya, Nonaktifkan"}
                    </button>
                </div>
            </dialog>
        </section>
    );
}

// ============ SUB-COMPONENTS ============

function SummaryCard({
    label,
    value,
    tone,
}: {
    label: string;
    value: number | string;
    tone: "neutral" | "success" | "warning" | "danger" | "info";
}) {
    const toneMap = {
        neutral: "text-espresso",
        success: "text-success",
        warning: "text-warning",
        danger: "text-error",
        info: "text-info",
    } as const;
    return (
        <div className="rounded-xl border border-beige/70 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(48,37,31,0.03)]">
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-warm-gray">{label}</p>
            <p className={`mt-1 text-xl font-bold tabular-nums ${toneMap[tone]}`}>{value}</p>
        </div>
    );
}

function SlotRow({
    slot,
    isBusy,
    onEdit,
    onToggle,
}: {
    slot: ProductionSlot;
    isBusy: boolean;
    onEdit: () => void;
    onToggle: () => void;
}) {
    const usage = getUsageState(slot);
    const ratio =
        slot.capacity > 0 ? Math.min(1, slot.reserved_capacity / slot.capacity) : 0;
    const percent = Math.round(ratio * 100);

    const barColor =
        usage === "full"
            ? "bg-error"
            : usage === "high"
                ? "bg-warning"
                : usage === "off"
                    ? "bg-beige"
                    : "bg-success";

    const barBg = usage === "off" ? "bg-beige/40" : "bg-ivory";

    const badgeMap: Record<UsageState, { label: string; cls: string }> = {
        off: { label: "Nonaktif", cls: "bg-beige/60 text-warm-gray-dark" },
        empty: { label: "Kosong", cls: "bg-info/10 text-info" },
        ok: { label: "Tersedia", cls: "bg-success/10 text-success" },
        high: { label: "Hampir Penuh", cls: "bg-warning/15 text-warning" },
        full: { label: "Penuh", cls: "bg-error/10 text-error" },
    };
    const badge = badgeMap[usage];

    return (
        <li className={`p-4 sm:p-5 ${usage === "off" ? "bg-ivory/30" : ""}`}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                {/* Kiri: jam + info */}
                <div className="flex min-w-0 items-start gap-3">
                    <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${usage === "off" ? "bg-beige/50 text-warm-gray" : "bg-mocha/10 text-mocha"}`}>
                        <ClockIcon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <p className={`text-sm font-semibold ${usage === "off" ? "text-warm-gray-dark" : "text-espresso"}`}>
                                {hhmm(slot.start_time)} – {hhmm(slot.end_time)}
                            </p>
                            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                                <span className={`h-1 w-1 rounded-full ${usage === "off" ? "bg-warm-gray" : usage === "full" ? "bg-error" : usage === "high" ? "bg-warning" : usage === "empty" ? "bg-info" : "bg-success"}`} />
                                {badge.label}
                            </span>
                        </div>

                        {/* Usage bar */}
                        <div className="mt-2 flex items-center gap-2.5">
                            <div className={`relative h-1.5 w-full max-w-[220px] overflow-hidden rounded-full ${barBg}`}>
                                <div
                                    className={`h-full rounded-full transition-all ${barColor}`}
                                    style={{ width: `${percent}%` }}
                                    aria-hidden="true"
                                />
                            </div>
                            <span className="whitespace-nowrap text-xs tabular-nums text-warm-gray-dark">
                                <span className="font-semibold text-espresso">{slot.reserved_capacity}</span>
                                <span className="text-warm-gray"> / {slot.capacity}</span>
                            </span>
                        </div>
                        <p className="mt-1 text-[11px] text-warm-gray-dark">
                            Sisa <span className="font-semibold text-espresso">{slot.remaining_capacity}</span> pcs
                        </p>
                    </div>
                </div>

                {/* Kanan: aksi */}
                <div className="flex shrink-0 items-center gap-1 self-start sm:self-center">
                    <button
                        type="button"
                        onClick={onEdit}
                        disabled={isBusy}
                        aria-label={`Edit slot ${hhmm(slot.start_time)}–${hhmm(slot.end_time)}`}
                        title="Edit slot"
                        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-warm-gray-dark transition-colors hover:bg-mocha/10 hover:text-mocha focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:opacity-40"
                    >
                        <PencilIcon className="h-4 w-4" />
                    </button>
                    <button
                        type="button"
                        onClick={onToggle}
                        disabled={isBusy}
                        aria-label={`${slot.is_available ? "Nonaktifkan" : "Aktifkan"} slot ${hhmm(slot.start_time)}–${hhmm(slot.end_time)}`}
                        title={slot.is_available ? "Nonaktifkan" : "Aktifkan"}
                        className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:opacity-40 ${slot.is_available
                                ? "text-warm-gray-dark hover:bg-error/10 hover:text-error"
                                : "text-success hover:bg-success/10"
                            }`}
                    >
                        <PowerIcon className="h-4 w-4" />
                    </button>
                </div>
            </div>
        </li>
    );
}