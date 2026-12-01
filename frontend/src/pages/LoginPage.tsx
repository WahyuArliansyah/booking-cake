// =============================================================
// LOGIN PAGE — "Halaman Masuk Booking Cake"
// =============================================================
//
// Halaman ini menampilkan form masuk untuk seluruh pengguna
// (Customer, Cashier, maupun Owner).
// Tampilan: desktop = panel brand di kiri + kartu form di kanan,
// handphone = kue SVG di atas + kartu form melengkung (lihat AuthLayout).
//
// ALUR LOGIKA SAAT USER MENGGUNAKAN HALAMAN INI:
// 1. Saat dibuka: cek `isLoading` dari AuthContext (apakah sedang
//    memulihkan sesi lama?). Jika sudah login -> langsung antar ke
//    dashboard sesuai role-nya.
// 2. Saat tombol "Masuk" ditekan:
//    a) Validasi input email & password di sisi frontend. Jika ada yang
//       kosong/salah, fokus diarahkan ke kolom pertama yang bermasalah.
//    b) Ubah tombol menjadi status `loading` (mengecil jadi lingkaran
//       dengan ring berputar selama proses login ke backend).
//    c) Jika gagal: tombol kembali normal, muncul pesan error yang
//       bergetar singkat agar mudah terlihat.
//    d) Jika berhasil: tombol berubah hijau dengan animasi centang,
//       lalu diarahkan ke halaman sesuai role (Customer/Cashier/Owner).
// 3. Pendaftaran akun baru dilakukan lewat halaman /register
//    (form email + password), bukan lewat akun Google/Facebook.
// =============================================================

import { useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { toApiError } from '../api/api-client';
import AuthLayout from '../components/AuthLayout';
import { AlertIcon, EyeIcon, EyeOffIcon, LockIcon, MailIcon } from '../components/Icons';
import LoadingScreen from '../components/LoadingScreen';
import SubmitButton, { type SubmitStatus } from '../components/SubmitButton';
import TextField from '../components/TextField';
import { useAuth } from '../context/AuthContext';
import { getDefaultRouteByRole } from '../routes/roleRedirect';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function LoginPage() {
    const { user, isLoading, login } = useAuth();
    const navigate = useNavigate();

    const emailInputRef = useRef<HTMLInputElement>(null);
    const passwordInputRef = useRef<HTMLInputElement>(null);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [status, setStatus] = useState<SubmitStatus>('idle');
    const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [errorKey, setErrorKey] = useState(0); // memicu ulang animasi getar

    // Tunggu pemeriksaan sesi awal agar form tidak berkedip jika user sebenarnya sudah login
    if (isLoading) {
        return <LoadingScreen message="Memeriksa sesi login Anda..." />;
    }

    // Sudah login sejak awal (bukan saat animasi sukses sedang berjalan): langsung ke halaman sesuai role
    if (user && status === 'idle') {
        return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
    }

    const busy = status !== 'idle';

    // Cegah pindah halaman lewat tautan saat proses login sedang berjalan
    const blockWhileBusy = (e: MouseEvent<HTMLAnchorElement>) => {
        if (busy) e.preventDefault();
    };

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (status !== 'idle') return;

        const errors: { email?: string; password?: string } = {};
        if (!email.trim()) errors.email = 'Email wajib diisi.';
        else if (!EMAIL_RE.test(email.trim())) errors.email = 'Format email belum benar.';
        if (!password) errors.password = 'Password wajib diisi.';

        setFieldErrors(errors);
        setFormError(null);
        if (Object.keys(errors).length > 0) {
            if (errors.email) emailInputRef.current?.focus();
            else if (errors.password) passwordInputRef.current?.focus();
            return;
        }

        setStatus('loading');
        // Animasi loading minimal 0,7 detik agar putaran tombol terasa mulus walau server cepat
        const [result] = await Promise.allSettled([login(email.trim(), password), wait(700)]);

        if (result.status === 'rejected') {
            const { message, fields } = toApiError(result.reason);
            setStatus('idle');
            setFieldErrors({ email: fields.email, password: fields.password });
            setFormError(message);
            setErrorKey((k) => k + 1);
            return;
        }

        setStatus('success');
        await wait(900);
        navigate(getDefaultRouteByRole(result.value.role), { replace: true });
    }

    return (
        <AuthLayout backDisabled={busy}>
            <h1 className="text-center text-2xl leading-tight font-semibold tracking-tight text-espresso lg:text-left lg:text-[28px]">
                Masuk<span className="lg:hidden"> ke Booking Cake</span>
            </h1>
            <p className="mx-auto mt-2 max-w-sm text-center text-[15px] leading-relaxed text-warm-gray-dark lg:mx-0 lg:max-w-none lg:text-left">
                Selamat datang kembali. Masuk untuk memesan kue atau memantau pesanan Anda.
            </p>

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

            <form onSubmit={handleSubmit} method="POST" noValidate className="mt-7 space-y-5">
                <TextField
                    inputRef={emailInputRef}
                    id="email"
                    name="email"
                    type="email"
                    label="Email"
                    placeholder="Masukkan Email Anda"
                    autoComplete="email"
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
                        if (fieldErrors.email) {
                            setFieldErrors((prev) => ({ ...prev, email: undefined }));
                        }
                    }}
                    error={fieldErrors.email}
                    disabled={busy}
                />

                <TextField
                    inputRef={passwordInputRef}
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    label="Password"
                    placeholder="Masukkan Password"
                    autoComplete="current-password"
                    enterKeyHint="done"
                    required
                    icon={<LockIcon />}
                    value={password}
                    onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) {
                            setFieldErrors((prev) => ({ ...prev, password: undefined }));
                        }
                    }}
                    error={fieldErrors.password}
                    disabled={busy}
                    labelAside={
                        <Link
                            to="/forgot-password"
                            onClick={blockWhileBusy}
                            className="rounded text-sm font-medium text-mocha underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-none"
                        >
                            Lupa password?
                        </Link>
                    }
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

                <div className="pt-1">
                    <SubmitButton status={status}>Masuk</SubmitButton>
                </div>
            </form>

            {/* ---------- Pendaftaran: form biasa lewat halaman /register (tanpa Google/Facebook) ---------- */}
            {/* Handphone: tombol outline */}
            <div className="mt-8 border-t border-beige pt-6 text-center lg:hidden">
                <p className="text-[15px] text-warm-gray-dark">Belum punya akun?</p>
                <Link
                    to="/register"
                    onClick={blockWhileBusy}
                    aria-disabled={busy}
                    className={`mt-3 flex h-12 w-full items-center justify-center rounded-xl border border-mocha/30 text-[15px] font-semibold text-mocha transition hover:border-mocha hover:bg-mocha/5 focus-visible:ring-4 focus-visible:ring-gold/30 focus-visible:outline-none ${busy ? 'pointer-events-none opacity-50' : ''
                        }`}
                >
                    Daftar akun baru
                </Link>
            </div>

            {/* Desktop: tautan teks */}
            <p className="mt-7 hidden border-t border-beige pt-6 text-center text-[15px] text-warm-gray-dark lg:block">
                Belum punya akun?{' '}
                <Link
                    to="/register"
                    onClick={blockWhileBusy}
                    className="rounded font-semibold text-mocha underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-none"
                >
                    Daftar sekarang
                </Link>
            </p>
        </AuthLayout>
    );
}