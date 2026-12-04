// =============================================================
// CUSTOMER LAYOUT — "Kerangka Halaman untuk Pelanggan"
// =============================================================
//
// Layout ini membungkus seluruh halaman milik Customer (Homepage,
// Katalog, Riwayat Pesanan, dll) sesuai arahan PRD §23.8:
// - Navbar di bagian atas
// - Area konten utama di tengah (<Outlet />)
// - Footer sederhana di bagian bawah
//
// Apa itu <Outlet />?
// Bayangkan bingkai foto: bingkai luar (navbar & footer) selalu sama,
// sedangkan isi di tengahnya (<Outlet />) berganti sesuai halaman
// yang sedang dibuka customer.
// =============================================================

import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import logoImg from "../assets/logo.png";
import LogoutButton from "../components/LogoutButton";
import { useAuth } from "../context/AuthContext";

const customerNavItems = [
  { to: "/", label: "Beranda" },
  { to: "/catalog", label: "Katalog" },
  { to: "/orders", label: "Pesanan Saya" },
];

export default function CustomerLayout() {
  const { user, isAuthenticated } = useAuth();
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isHome = pathname === "/";

  return (
    <div className="flex min-h-dvh flex-col bg-ivory text-espresso">
      {/* Skip link agar pengguna keyboard bisa langsung melompat ke konten utama */}
      <a href="#main-content" className="skip-link">
        Langsung ke konten utama
      </a>

      {/* Navbar Atas */}
      <header className="sticky top-0 z-30 border-b border-beige bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          {/* Brand Logo */}
          <Link
            to="/"
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-espresso"
          >
            <img
              src={logoImg}
              alt=""
              aria-hidden="true"
              className="h-9 w-9 shrink-0 rounded-xl border border-beige bg-white object-contain p-1"
            />
            <span>Booking Cake</span>
          </Link>

          {/* Navigasi Desktop */}
          <nav aria-label="Navigasi Pelanggan" className="hidden items-center gap-1 md:flex">
            <ul className="flex items-center gap-1">
              {customerNavItems.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === "/"}
                    className={({ isActive }) =>
                      `inline-flex min-h-10 items-center rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${isActive
                        ? "bg-mocha text-white"
                        : "text-espresso hover:bg-beige/60"
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          {/* Aksi Pengguna (Desktop) */}
          <div className="hidden items-center gap-3 md:flex">
            {isAuthenticated && user ? (
              <>
                <div className="text-right">
                  <p className="text-sm font-semibold text-espresso">{user.full_name}</p>
                  <p className="text-xs capitalize text-warm-gray">{user.role}</p>
                </div>
                {user.role === "owner" && (
                  <Link
                    to="/owner/dashboard"
                    className="inline-flex min-h-10 items-center rounded-lg border border-gold px-3 py-2 text-xs font-semibold text-mocha transition-colors hover:bg-beige/50"
                  >
                    Dashboard Owner
                  </Link>
                )}
                {user.role === "cashier" && (
                  <Link
                    to="/cashier/dashboard"
                    className="inline-flex min-h-10 items-center rounded-lg border border-gold px-3 py-2 text-xs font-semibold text-mocha transition-colors hover:bg-beige/50"
                  >
                    Dashboard Cashier
                  </Link>
                )}
                <LogoutButton />
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-10 items-center rounded-lg px-4 py-2 text-sm font-medium text-espresso transition-colors hover:bg-beige/60"
                >
                  Masuk
                </Link>
                <Link
                  to="/register"
                  className="inline-flex min-h-10 items-center rounded-lg bg-mocha px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-mocha-dark"
                >
                  Daftar
                </Link>
              </>
            )}
          </div>

          {/* Tombol Menu Mobile */}
          <button
            type="button"
            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-beige text-espresso md:hidden"
            aria-expanded={mobileMenuOpen}
            aria-controls="customer-mobile-menu"
            aria-label={mobileMenuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            <svg
              aria-hidden="true"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>

        {/* Menu Navigasi Mobile */}
        {mobileMenuOpen && (
          <nav
            id="customer-mobile-menu"
            aria-label="Navigasi Pelanggan Mobile"
            className="border-t border-beige bg-white px-4 py-3 md:hidden"
          >
            <ul className="space-y-1">
              {customerNavItems.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === "/"}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-11 items-center rounded-lg px-3.5 py-2 text-sm font-medium ${isActive ? "bg-mocha text-white" : "text-espresso hover:bg-beige/50"
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="mt-3 border-t border-beige pt-3">
              {isAuthenticated && user ? (
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-espresso">{user.full_name}</p>
                    <p className="text-xs capitalize text-warm-gray">{user.role}</p>
                  </div>
                  <LogoutButton onLogoutComplete={() => setMobileMenuOpen(false)} />
                </div>
              ) : (
                <div className="flex gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-beige text-sm font-medium text-espresso"
                  >
                    Masuk
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-mocha text-sm font-semibold text-white"
                  >
                    Daftar
                  </Link>
                </div>
              )}
            </div>
          </nav>
        )}
      </header>

      {/* Area Konten Utama */}
      <main
        id="main-content"
        tabIndex={-1}
        className={
          isHome
            ? "w-full flex-1"
            : "mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6"
        }
      >
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-beige bg-white/70 py-5 text-center text-xs text-warm-gray">
        <p>Booking Cake &middot; Modern Luxury Patisserie</p>
      </footer>
    </div>
  );
}