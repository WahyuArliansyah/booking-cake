// =============================================================
// PROFIL SAYA — PRD §4.1 & §10.1 (Halaman Profil)
// =============================================================
//
// - Nama dan nomor telepon bisa diubah.
// - Email dan role hanya ditampilkan (tidak boleh diubah, PRD §14.1).
// - Foto profil diunggah lewat endpoint khusus; frontend tidak pernah
//   mengirim URL foto sendiri.
//
// Validasi di sini hanya untuk memberi pesan lebih cepat. Aturan yang
// sebenarnya tetap dijalankan backend (updateProfileSchema).
// =============================================================

import {
    useId,
    useRef,
    useState,
    type ChangeEvent,
    type FormEvent,
} from "react";
import { toApiError } from "../../api/api-client";
import {
    deleteAvatarApi,
    updateMeApi,
    uploadAvatarApi,
    type UpdateProfileRequest,
} from "../../api/profile-api";
import UserAvatar from "../../components/UserAvatar";
import { useAuth } from "../../context/AuthContext";
import type { User } from "../../types/auth";

// ---------- Aturan (disamakan dengan backend) ----------

const NAME_RE = /^[\p{L}\p{N} .'-]+$/u;
const RESERVED_NAME_RE = /\b(admin|administrator|owner|cashier|kasir)\b/i;
const PHONE_RE = /^(\+62|62|0)8[0-9]{8,12}$/;

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

function validateName(value: string): string | null {
    if (value.length < 2) return "Nama minimal 2 karakter.";
    if (value.length > 50) return "Nama maksimal 50 karakter.";
    if (!NAME_RE.test(value)) {
        return "Nama hanya boleh berisi huruf, angka, spasi, titik, apostrof, dan strip.";
    }
    if (RESERVED_NAME_RE.test(value)) {
        return "Nama tidak boleh menggunakan kata yang menyerupai peran pengelola toko.";
    }
    return null;
}

function validatePhone(value: string): string | null {
    if (value === "") return null; // opsional, kosong berarti hapus nomor
    return PHONE_RE.test(value) ? null : "Nomor telepon tidak valid (contoh: 081234567890).";
}

const ROLE_LABELS: Record<string, string> = {
    customer: "Customer",
    cashier: "Cashier",
    owner: "Owner",
};

// ---------- Gaya ----------

const FOCUS =
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mocha";
const BTN_BASE = `inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100 ${FOCUS}`;
const BTN_PRIMARY = `${BTN_BASE} bg-mocha text-white hover:bg-mocha-dark`;
const BTN_SECONDARY = `${BTN_BASE} border border-beige bg-white text-espresso hover:bg-beige/50`;
const INPUT =
    "min-h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-espresso placeholder:text-warm-gray focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-mocha";

// ---------- Tipe & komponen kecil ----------

type Feedback = { type: "success" | "error"; text: string } | null;
type FieldErrors = { full_name?: string; phone?: string };

function FeedbackMessage({ feedback }: { feedback: Feedback }) {
    return (
        <div aria-live="polite" className="min-h-5 text-sm">
            {feedback && (
                <p
                    role={feedback.type === "error" ? "alert" : "status"}
                    className={feedback.type === "error" ? "text-[#A33F3F]" : "text-[#2E6B4B]"}
                >
                    {feedback.text}
                </p>
            )}
        </div>
    );
}

// ---------- Kartu foto profil ----------

function PhotoCard({ user }: { user: User }) {
    const { updateUser } = useAuth();
    const fileRef = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const [confirmRemove, setConfirmRemove] = useState(false);
    const [feedback, setFeedback] = useState<Feedback>(null);

    const hasPhoto = Boolean(user.avatar_url);

    const handlePick = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = ""; // supaya file yang sama bisa dipilih lagi
        if (!file) return;
        setConfirmRemove(false);

        if (!ACCEPTED_TYPES.includes(file.type)) {
            setFeedback({ type: "error", text: "Format foto harus JPG, PNG, atau WebP." });
            return;
        }
        if (file.size > MAX_AVATAR_BYTES) {
            setFeedback({ type: "error", text: "Ukuran foto maksimal 2 MB." });
            return;
        }

        setBusy(true);
        setFeedback(null);
        try {
            const { data } = await uploadAvatarApi(file);
            if (data.data) updateUser(data.data);
            setFeedback({ type: "success", text: data.message || "Foto profil diperbarui." });
        } catch (error) {
            setFeedback({ type: "error", text: toApiError(error).message });
        } finally {
            setBusy(false);
        }
    };

    const handleRemove = async () => {
        setBusy(true);
        setFeedback(null);
        try {
            const { data } = await deleteAvatarApi();
            if (data.data) updateUser(data.data);
            setConfirmRemove(false);
            setFeedback({ type: "success", text: data.message || "Foto profil dihapus." });
        } catch (error) {
            setFeedback({ type: "error", text: toApiError(error).message });
        } finally {
            setBusy(false);
        }
    };

    return (
        <section
            aria-labelledby="photo-heading"
            className="rounded-3xl border border-beige bg-white p-6 text-center"
        >
            <h2 id="photo-heading" className="sr-only">
                Foto profil
            </h2>

            <div className="inline-block" aria-busy={busy}>
                <div className={`transition-opacity ${busy ? "opacity-50" : ""}`}>
                    <UserAvatar
                        name={user.full_name}
                        url={user.avatar_url}
                        className="h-28 w-28 text-3xl ring-2 ring-gold ring-offset-4 ring-offset-white"
                    />
                </div>
            </div>

            <p className="mt-5 text-lg font-semibold text-espresso">{user.full_name}</p>
            <p className="break-all text-sm text-warm-gray-dark">{user.email}</p>
            <span className="mt-3 inline-flex rounded-full bg-beige/70 px-3 py-1 text-xs font-semibold text-mocha">
                {ROLE_LABELS[user.role] ?? user.role}
            </span>

            <input
                ref={fileRef}
                type="file"
                accept={ACCEPTED_TYPES.join(",")}
                onChange={handlePick}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
            />

            <div className="mt-6 flex flex-col gap-2">
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileRef.current?.click()}
                    className={BTN_SECONDARY}
                >
                    {busy ? "Memproses…" : hasPhoto ? "Ganti foto" : "Unggah foto"}
                </button>

                {hasPhoto && !confirmRemove && (
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmRemove(true)}
                        className={`${BTN_BASE} text-[#A33F3F] hover:bg-error/5`}
                    >
                        Hapus foto
                    </button>
                )}

                {hasPhoto && confirmRemove && (
                    <div className="rounded-2xl bg-ivory p-3">
                        <p className="text-sm text-espresso">Hapus foto profil?</p>
                        <div className="mt-2 flex gap-2">
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => setConfirmRemove(false)}
                                className={`${BTN_SECONDARY} flex-1`}
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={handleRemove}
                                className={`${BTN_BASE} flex-1 bg-error text-white hover:bg-[#A33F3F]`}
                            >
                                Ya, hapus
                            </button>
                        </div>
                    </div>
                )}
            </div>

            <p className="mt-3 text-xs text-warm-gray-dark">JPG, PNG, atau WebP, maksimal 2 MB.</p>
            <div className="mt-2">
                <FeedbackMessage feedback={feedback} />
            </div>
        </section>
    );
}

// ---------- Form informasi akun ----------

function InfoForm({ user }: { user: User }) {
    const { updateUser } = useAuth();
    const nameId = useId();
    const phoneId = useId();
    const emailId = useId();

    const [name, setName] = useState(user.full_name);
    const [phone, setPhone] = useState(user.phone ?? "");
    const [errors, setErrors] = useState<FieldErrors>({});
    const [feedback, setFeedback] = useState<Feedback>(null);
    const [saving, setSaving] = useState(false);

    const nameTrim = name.trim();
    const phoneTrim = phone.trim();
    const nameChanged = nameTrim !== user.full_name;
    const phoneChanged = phoneTrim !== (user.phone ?? "");
    const dirty = nameChanged || phoneChanged;

    const handleReset = () => {
        setName(user.full_name);
        setPhone(user.phone ?? "");
        setErrors({});
        setFeedback(null);
    };

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        if (!dirty || saving) return;

        // Hanya kolom yang berubah yang divalidasi dan dikirim.
        // Nama lama yang tidak diubah tidak akan memblokir penyimpanan telepon.
        const nextErrors: FieldErrors = {};
        const payload: UpdateProfileRequest = {};

        if (nameChanged) {
            const problem = validateName(nameTrim);
            if (problem) nextErrors.full_name = problem;
            else payload.full_name = nameTrim;
        }
        if (phoneChanged) {
            const problem = validatePhone(phoneTrim);
            if (problem) nextErrors.phone = problem;
            else payload.phone = phoneTrim === "" ? null : phoneTrim;
        }

        setErrors(nextErrors);
        if (Object.keys(nextErrors).length > 0) return;

        setSaving(true);
        setFeedback(null);
        try {
            const { data } = await updateMeApi(payload);
            if (data.data) {
                updateUser(data.data);
                setName(data.data.full_name);
                setPhone(data.data.phone ?? "");
            }
            setFeedback({ type: "success", text: data.message || "Profil berhasil diperbarui." });
        } catch (error) {
            const parsed = toApiError(error);
            setErrors({ full_name: parsed.fields.full_name, phone: parsed.fields.phone });
            setFeedback({ type: "error", text: parsed.message });
        } finally {
            setSaving(false);
        }
    };

    return (
        <section
            aria-labelledby="info-heading"
            className="rounded-3xl border border-beige bg-white p-6 sm:p-8"
        >
            <h2 id="info-heading" className="text-lg font-semibold text-espresso">
                Informasi akun
            </h2>
            <p className="mt-1 text-sm text-warm-gray-dark">
                Data ini dipakai toko untuk menghubungi Anda tentang pesanan.
            </p>

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
                {/* Nama */}
                <div>
                    <label htmlFor={nameId} className="text-sm font-semibold text-espresso">
                        Nama lengkap
                    </label>
                    <input
                        id={nameId}
                        type="text"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => {
                            setName(e.target.value);
                            setErrors((prev) => ({ ...prev, full_name: undefined }));
                            setFeedback(null);
                        }}
                        aria-invalid={errors.full_name ? true : undefined}
                        aria-describedby={errors.full_name ? `${nameId}-error` : undefined}
                        className={`${INPUT} mt-1.5 ${errors.full_name ? "border-error" : "border-beige"}`}
                    />
                    {errors.full_name && (
                        <p id={`${nameId}-error`} role="alert" className="mt-1.5 text-sm text-[#A33F3F]">
                            {errors.full_name}
                        </p>
                    )}
                </div>

                {/* Telepon */}
                <div>
                    <label htmlFor={phoneId} className="text-sm font-semibold text-espresso">
                        Nomor telepon{" "}
                        <span className="font-normal text-warm-gray-dark">(opsional)</span>
                    </label>
                    <input
                        id={phoneId}
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder="081234567890"
                        value={phone}
                        onChange={(e) => {
                            setPhone(e.target.value);
                            setErrors((prev) => ({ ...prev, phone: undefined }));
                            setFeedback(null);
                        }}
                        aria-invalid={errors.phone ? true : undefined}
                        aria-describedby={`${phoneId}-hint${errors.phone ? ` ${phoneId}-error` : ""}`}
                        className={`${INPUT} mt-1.5 ${errors.phone ? "border-error" : "border-beige"}`}
                    />
                    <p id={`${phoneId}-hint`} className="mt-1.5 text-xs text-warm-gray-dark">
                        Contoh: 081234567890 atau +6281234567890. Kosongkan untuk menghapus nomor.
                    </p>
                    {errors.phone && (
                        <p id={`${phoneId}-error`} role="alert" className="mt-1 text-sm text-[#A33F3F]">
                            {errors.phone}
                        </p>
                    )}
                </div>

                {/* Email (hanya baca) */}
                <div>
                    <label htmlFor={emailId} className="text-sm font-semibold text-espresso">
                        Email
                    </label>
                    <input
                        id={emailId}
                        type="email"
                        value={user.email}
                        readOnly
                        aria-readonly="true"
                        aria-describedby={`${emailId}-hint`}
                        className={`${INPUT} mt-1.5 cursor-not-allowed border-beige bg-ivory text-warm-gray-dark`}
                    />
                    <p id={`${emailId}-hint`} className="mt-1.5 text-xs text-warm-gray-dark">
                        Email dipakai untuk masuk, jadi tidak dapat diubah.
                    </p>
                </div>

                <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
                    <FeedbackMessage feedback={feedback} />
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <button
                            type="button"
                            onClick={handleReset}
                            disabled={!dirty || saving}
                            className={BTN_SECONDARY}
                        >
                            Batalkan perubahan
                        </button>
                        <button type="submit" disabled={!dirty || saving} className={BTN_PRIMARY}>
                            {saving ? "Menyimpan…" : "Simpan perubahan"}
                        </button>
                    </div>
                </div>
            </form>
        </section>
    );
}

// =============================================================
// HALAMAN
// =============================================================

export default function ProfilePage() {
    const { user } = useAuth();

    if (!user) {
        return (
            <div
                role="status"
                aria-label="Memuat profil"
                className="mx-auto grid max-w-4xl gap-6 md:grid-cols-[280px_1fr]"
            >
                <div className="h-80 animate-pulse rounded-3xl bg-beige/60" />
                <div className="h-96 animate-pulse rounded-3xl bg-beige/60" />
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-4xl space-y-6">
            <header>
                <h1 className="text-2xl font-semibold tracking-tight text-espresso sm:text-3xl">
                    Profil Saya
                </h1>
                <p className="mt-1 text-sm text-warm-gray-dark">
                    Kelola informasi akun yang dipakai untuk pesanan Anda.
                </p>
            </header>

            <div className="grid gap-6 md:grid-cols-[280px_1fr] md:items-start">
                <PhotoCard user={user} />
                {/* key: form dibuat ulang jika akun berganti, supaya isian tidak terbawa */}
                <InfoForm key={user.id} user={user} />
            </div>
        </div>
    );
}