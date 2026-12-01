// =============================================================
// REGISTER PAGE — "Halaman Pendaftaran Akun Customer"
// =============================================================
//
// Halaman ini digunakan Customer baru untuk membuat akun
// (sesuai PRD §10.1, FR-01, dan §14.1) menggunakan AuthLayout
// agar tampilan desktop dan mobile seragam dengan LoginPage.
//
// ATURAN PENTING SESUAI PRD & BACKEND:
// - Pendaftaran publik SELALU menghasilkan role "customer" (diatur di backend).
// - Akun Owner dan Cashier tidak bisa dibuat dari halaman ini.
// - Validasi input di frontend disamakan dengan backend (auth.controller.ts):
//   * Nama lengkap : 2-50 karakter, huruf/angka/spasi/titik/apostrof/strip,
//                    tidak boleh mengandung kata peran (admin/owner/cashier/kasir)
//   * Email        : format email valid
//   * Nomor HP     : opsional, format Indonesia (08.../628.../+628...)
//   * Password     : 8-72 karakter, wajib ada huruf dan angka
//
// ALUR SETELAH KLIK "DAFTAR":
// - Jika Supabase tidak mewajibkan konfirmasi email (dapat session langsung):
//   Tombol hijau centang -> otomatis masuk ke Beranda Customer ("/").
// - Jika Supabase mewajibkan konfirmasi email:
//   Tampilkan kartu sukses berisi instruksi cek inbox email sebelum login.
// =============================================================

import { useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { toApiError } from '../api/api-client';
import AuthLayout from '../components/AuthLayout';
import {
    AlertIcon,
    CheckCircleIcon,
    EyeIcon,
    EyeOffIcon,
    LockIcon,
    MailIcon,
    PhoneIcon,
    UserIcon,
} from '../components/Icons';
import LoadingScreen from '../components/LoadingScreen';
import SubmitButton, { type SubmitStatus } from '../components/SubmitButton';
import TextField from '../components/TextField';
import { useAuth } from '../context/AuthContext';
import { getDefaultRouteByRole } from '../routes/roleRedirect';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(\+62|62|0)8[0-9]{8,12}$/;
const NAME_CHAR_RE = /^[\p{L}\p{N} .'-]+$/u;
const FORBIDDEN_NAME_RE = /\b(admin|administrator|owner|cashier|kasir)\b/i;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface RegisterFieldErrors {
    full_name?: string;
    email?: string;
    phone?: string;
    password?: string;
}

export default function RegisterPage() {
    const { user, isLoading, register } = useAuth();
    const navigate = useNavigate();

    const fullNameRef = useRef<HTMLInputElement>(null);
    const emailRef = useRef<HTMLInputElement>(null);
    const phoneRef = useRef<HTMLInputElement>(null);
    const passwordRef = useRef<HTMLInputElement>(null);

    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const [status, setStatus] = useState<SubmitStatus>('idle');
    const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [errorKey, setErrorKey] = useState(0);
    const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);

    if (isLoading) {
        return <LoadingScreen message="Memeriksa sesi login Anda..." />;
    }

    // Jika user sudah login (bukan saat animasi sukses berjalan), arahkan ke dashboard rolenya
    if (user && status === 'idle') {
        return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
    }

    const busy = status !== 'idle';

    const blockWhileBusy = (e: MouseEvent<HTMLAnchorElement>) => {
        if (busy) e.preventDefault();
    };

    const clearFieldError = (field: keyof RegisterFieldErrors) => {
        if (fieldErrors[field]) {
            setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
        }
    };

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (status !== 'idle') return;

        const trimmedName = fullName.trim();
        const trimmedEmail = email.trim();
        const trimmedPhone = phone.trim();

        const errors: RegisterFieldErrors = {};

        if (trimmedName.length < 2) {
            errors.full_name = 'Nama lengkap minimal 2 karakter.';
        } else if (trimmedName.length > 50) {
            errors.full_name = 'Nama lengkap maksimal 50 karakter.';
        } else if (!NAME_CHAR_RE.test(trimmedName)) {
            errors.full_name =
                'Nama hanya boleh berisi huruf, angka, spasi, titik, apostrof, dan strip.';
        } else if (FORBIDDEN_NAME_RE.test(trimmedName)) {
            errors.full_name = 'Nama tidak boleh menggunakan kata peran pengelola toko.';
        }

        if (!trimmedEmail) {
            errors.email = 'Email wajib diisi.';
        } else if (!EMAIL_RE.test(trimmedEmail)) {
            errors.email = 'Format email belum benar.';
        }

        if (trimmedPhone && !PHONE_RE.test(trimmedPhone)) {
            errors.phone = 'Nomor telepon tidak valid (contoh: 081234567890).';
        }

        if (password.length < 8) {
            errors.password = 'Password minimal 8 karakter.';
        } else if (password.length > 72) {
            errors.password = 'Password maksimal 72 karakter.';
        } else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
            errors.password = 'Password harus mengandung kombinasi huruf dan angka.';
        }

        setFieldErrors(errors);
        setFormError(null);

        if (Object.keys(errors).length > 0) {
            if (errors.full_name) fullNameRef.current?.focus();
            else if (errors.email) emailRef.current?.focus();
            else if (errors.phone) phoneRef.current?.focus();
            else if (errors.password) passwordRef.current?.focus();
            return;
        }

        setStatus('loading');
        const payload = {
            full_name: trimmedName,
            email: trimmedEmail,
            password,
            ...(trimmedPhone ? { phone: trimmedPhone } : {}),
        };

        const [result] = await Promise.allSettled([register(payload), wait(700)]);

        if (result.status === 'rejected') {
            const { message, fields } = toApiError(result.reason);
            setStatus('idle');
            setFieldErrors({
                full_name: fields.full_name,
                email: fields.email,
                phone: fields.phone,
                password: fields.password,
            });
            setFormError(message);
            setErrorKey((k) => k + 1);
            return;
        }

        setStatus('success');
        await wait(900);

        if (result.value.requiresConfirmation) {
            setStatus('idle');
            setConfirmationMessage(result.value.message);
            return;
        }

        navigate(getDefaultRouteByRole(result.value.user.role), { replace: true });
    }

    if (confirmationMessage) {
        return (
            <AuthLayout showBackButton={false}>
                <h1 className="text-center text-2xl leading-tight font-semibold tracking-tight text-espresso lg:text-left lg:text-[28px]">
                    Verifikasi Email
                </h1>
                <p className="mx-auto mt-2 max-w-sm text-center text-[15px] leading-relaxed text-warm-gray-dark lg:mx-0 lg:max-w-none lg:text-left">
                    Satu langkah lagi sebelum Anda bisa mulai memesan kue.
                </p>

                <div
                    role="status"
                    className="mt-6 rounded-2xl border border-success/30 bg-success/[0.06] p-5 text-espresso"
                >
                    <div className="flex items-start gap-3">
                        <CheckCircleIcon className="mt-0.5 h-6 w-6 shrink-0 text-success" />
                        <div>
                            <p className="font-semibold">Pendaftaran Berhasil</p>
                            <p className="mt-1 text-sm leading-relaxed text-warm-gray-dark">
                                {confirmationMessage}
                            </p>
                        </div>
                    </div>
                </div>

                <Link
                    to="/login"
                    className="mt-6 flex h-12 w-full items-center justify-center rounded-xl bg-mocha text-[15px] font-semibold text-ivory shadow-[0_10px_22px_-10px_rgba(96,70,50,0.6)] transition-colors hover:bg-mocha-dark"
                >
                    Lanjut ke Halaman Masuk
                </Link>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout backDisabled={busy} showBackButton={false}>
            <h1 className="text-center text-2xl leading-tight font-semibold tracking-tight text-espresso lg:text-left lg:text-[28px]">
                Daftar<span className="lg:hidden"> Akun Baru</span>
            </h1>
            {/* <p className="mx-auto mt-2 max-w-sm text-center text-[15px] leading-relaxed text-warm-gray-dark lg:mx-0 lg:max-w-none lg:text-left">
                Buat akun Customer untuk memesan Ready Stock, Pre-order, hingga Custom Cake.
            </p> */}

            {formError && (
                <div
                    key={errorKey}
                    role="alert"
                    className="shake mt-6 flex items-start gap-3 rounded-xl border border-error/30 bg-error/[0.06] px-4 py-3 text-sm text-espresso"
                >
                    <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-error" />
                    <span>{formError}</span>
                </div>
            )}

            <form onSubmit={handleSubmit} method="POST" noValidate className="mt-6 space-y-4">
                <TextField
                    inputRef={fullNameRef}
                    id="full_name"
                    name="full_name"
                    type="text"
                    label="Nama Lengkap"
                    placeholder="Masukkan Nama Anda"
                    autoComplete="name"
                    enterKeyHint="next"
                    required
                    icon={<UserIcon />}
                    value={fullName}
                    onChange={(e) => {
                        setFullName(e.target.value);
                        clearFieldError('full_name');
                    }}
                    error={fieldErrors.full_name}
                    disabled={busy}
                />

                <TextField
                    inputRef={emailRef}
                    id="register-email"
                    name="email"
                    type="email"
                    label="Email"
                    placeholder="Masukkan Email Anda"
                    autoComplete="username"
                    inputMode="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="next"
                    required
                    icon={<MailIcon />}
                    value={email}
                    onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError('email');
                    }}
                    error={fieldErrors.email}
                    disabled={busy}
                />

                <TextField
                    inputRef={phoneRef}
                    id="phone"
                    name="phone"
                    type="tel"
                    label="Nomor Telepon"
                    placeholder="Masukkan Nomor Telepon Anda"
                    autoComplete="tel"
                    inputMode="tel"
                    enterKeyHint="next"
                    icon={<PhoneIcon />}
                    value={phone}
                    onChange={(e) => {
                        setPhone(e.target.value);
                        clearFieldError('phone');
                    }}
                    error={fieldErrors.phone}
                    disabled={busy}
                />

                <div>
                    <TextField
                        inputRef={passwordRef}
                        id="register-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        label="Password"
                        placeholder="Minimal 8 karakter (huruf & angka)"
                        autoComplete="new-password"
                        enterKeyHint="done"
                        required
                        aria-describedby={
                            fieldErrors.password ? 'register-password-error' : 'password-hint'
                        }
                        icon={<LockIcon />}
                        value={password}
                        onChange={(e) => {
                            setPassword(e.target.value);
                            clearFieldError('password');
                        }}
                        error={fieldErrors.password}
                        disabled={busy}
                        trailing={
                            <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                                aria-pressed={showPassword}
                                className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-warm-gray transition hover:bg-beige/60 hover:text-mocha focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-none"
                            >
                                {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                            </button>
                        }
                    />
                    {!fieldErrors.password && (
                        <p id="password-hint" className="mt-1.5 text-xs text-warm-gray-dark">
                            Minimal 8 karakter dan wajib mengandung huruf serta angka.
                        </p>
                    )}
                </div>

                <div className="pt-2">
                    <SubmitButton status={status}>Daftar Akun</SubmitButton>
                </div>
            </form>

            {/* Handphone: tombol outline */}
            <div className="mt-8 border-t border-beige pt-6 text-center lg:hidden">
                <p className="text-[15px] text-warm-gray-dark">Sudah punya akun?</p>
                <Link
                    to="/login"
                    onClick={blockWhileBusy}
                    aria-disabled={busy}
                    className={`mt-3 flex h-12 w-full items-center justify-center rounded-xl border border-mocha/30 text-[15px] font-semibold text-mocha transition hover:border-mocha hover:bg-mocha/5 focus-visible:ring-4 focus-visible:ring-gold/30 focus-visible:outline-none ${busy ? 'pointer-events-none opacity-50' : ''
                        }`}
                >
                    Masuk ke akun
                </Link>
            </div>

            {/* Desktop: tautan teks */}
            <p className="mt-7 hidden border-t border-beige pt-6 text-center text-[15px] text-warm-gray-dark lg:block">
                Sudah punya akun?{' '}
                <Link
                    to="/login"
                    onClick={blockWhileBusy}
                    className="rounded font-semibold text-mocha underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-none"
                >
                    Masuk di sini
                </Link>
            </p>
        </AuthLayout>
    );
}
