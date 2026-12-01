// =============================================================
// AUTH LAYOUT — kerangka halaman Masuk & Daftar
// =============================================================
//
// DESKTOP / LAPTOP (>= 1024px)
//   [ panel Deep Mocha: logo, kue SVG, tagline ] [ kartu form putih ]
//
// HANDPHONE & TABLET (< 1024px)
//   [ latar Deep Mocha dengan kue SVG di atas ]
//   [ kartu putih melengkung berisi form di bawahnya ]
//
// Isi form (children) diberikan oleh halaman pemakai (Login / Register).
// =============================================================

import type { MouseEvent, ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import BrandCake from './BrandCake';
import { ArrowLeftIcon } from './Icons';
import Wordmark from './WordMark';

const orderTypes = [
    { title: 'Ready Stock', desc: 'Siap diambil dari stok yang tersedia.' },
    { title: 'Pre-order', desc: 'Pilih sendiri tanggal pengambilan.' },
    { title: 'Custom Cake', desc: 'Rancang kue sesuai keinginan Anda.' },
];

interface Props {
    children: ReactNode;
    /** Nonaktifkan tombol kembali (mis. saat proses login berjalan) */
    backDisabled?: boolean;
    /** Tampilkan tombol "Kembali ke beranda" (default: true). */
    showBackButton?: boolean;
}

export default function AuthLayout({
    children,
    backDisabled = false,
    showBackButton = true,
}: Props) {
    const { pathname } = useLocation();

    const handleBackClick = (e: MouseEvent<HTMLAnchorElement>) => {
        if (backDisabled) e.preventDefault();
    };

    const disabledStyle = backDisabled ? 'pointer-events-none opacity-50' : '';

    return (
        <div className="min-h-svh bg-mocha lg:grid lg:grid-cols-[1.05fr_1fr] lg:gap-4 lg:bg-ivory lg:p-4">
            {/* ---------- Panel brand (hanya desktop) ---------- */}
            <aside className="relative hidden flex-col justify-between overflow-hidden rounded-2xl bg-mocha p-10 text-ivory lg:flex lg:h-[calc(100svh-2rem)] lg:min-h-[640px] xl:p-14">
                <Wordmark tone="light" />

                <div className="flex min-h-0 flex-1 items-center justify-center py-4">
                    <BrandCake className="h-full max-h-[min(44vh,400px)] w-auto" />
                </div>

                <div>
                    <h2 className="max-w-md text-[28px] leading-tight font-semibold tracking-tight xl:text-3xl">
                        Pesan kue favorit, ambil di hari yang Anda pilih.
                    </h2>
                    <p className="mt-3 text-[15px] text-ivory/75">
                        Cukup DP 50% untuk mengamankan pesanan Anda.
                    </p>

                    <ul className="mt-7 max-w-md">
                        {orderTypes.map((t) => (
                            <li
                                key={t.title}
                                className="flex items-baseline justify-between gap-6 border-t border-gold/30 py-3"
                            >
                                <span className="text-[15px] font-semibold">{t.title}</span>
                                <span className="text-right text-sm text-ivory/70">{t.desc}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </aside>

            {/* ---------- Sisi form ---------- */}
            <main className="mx-auto flex min-h-svh w-full max-w-[30rem] flex-col lg:mx-0 lg:min-h-0 lg:max-w-none lg:items-center lg:justify-start lg:px-5 lg:pt-5 lg:pb-10">
                {/* Latar handphone: kue SVG + tombol kembali (bulat) */}
                <div className="relative px-4 pt-4 pb-12 lg:hidden">
                    {showBackButton && (
                        <Link
                            to="/"
                            title="Kembali ke beranda"
                            aria-label="Kembali ke beranda"
                            aria-disabled={backDisabled}
                            onClick={handleBackClick}
                            className={`group absolute top-4 left-4 z-10 grid h-10 w-10 place-items-center rounded-full border border-gold/40 bg-ivory/10 text-ivory backdrop-blur-sm transition hover:bg-ivory/20 focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-none ${disabledStyle}`}
                        >
                            <ArrowLeftIcon className="h-5 w-5 transition-transform duration-200 group-hover:-translate-x-0.5" />
                        </Link>
                    )}

                    <BrandCake className="mx-auto h-[28svh] max-h-68 min-h-44 w-auto" />
                </div>

                <div key={pathname} className="rise-in flex w-full flex-1 flex-col lg:max-w-[26rem] lg:flex-none">
                    {/* Tombol kembali versi desktop (teks) */}
                    {showBackButton && (
                        <Link
                            to="/"
                            aria-disabled={backDisabled}
                            onClick={handleBackClick}
                            className={`group -ml-2 mb-3 hidden h-10 items-center gap-2 rounded-lg px-2 text-sm font-medium text-warm-gray-dark transition hover:text-mocha focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-none lg:inline-flex ${disabledStyle}`}
                        >
                            <ArrowLeftIcon className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
                            Kembali ke beranda
                        </Link>
                    )}

                    {/* Gelombang atas kartu form (hanya handphone) — ikut naik bersama kartu */}
                    <svg
                        aria-hidden="true"
                        viewBox="0 0 1440 120"
                        preserveAspectRatio="none"
                        className="relative z-10 -mt-12 -mb-px block h-14 w-full shrink-0 fill-white lg:hidden"
                    >
                        <path d="M0,36 C240,6 480,34 740,72 C1000,110 1240,104 1440,56 L1440,122 L0,122 Z" />
                    </svg>

                    {/* Kartu form */}
                    <div className="relative flex-1 bg-white px-6 pt-3 pb-10 lg:flex-none lg:rounded-2xl lg:border lg:border-beige lg:p-9 lg:shadow-[0_1px_2px_rgba(48,37,31,0.04),0_24px_48px_-24px_rgba(48,37,31,0.18)]">
                        {children}
                    </div>
                </div>
            </main>
        </div>
    );
}