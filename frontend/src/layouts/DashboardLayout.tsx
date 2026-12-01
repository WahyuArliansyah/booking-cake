// =============================================================
// DASHBOARD LAYOUT (SHARED) — "Kerangka Dashboard Internal"
// =============================================================
//
// File ini adalah kerangka bersama untuk halaman internal toko
// (Cashier dan Owner) sesuai PRD §23.9 & §23.10:
// - Sidebar navigasi di sisi kiri (berubah jadi drawer di layar HP)
// - Topbar profil pengguna di bagian atas
// - Area konten utama (<Outlet />)
//
// Kenapa dibuat satu file bersama lalu dipakai oleh CashierLayout
// dan OwnerLayout?
// Supaya desain, responsivitas mobile, dan logika tombol Logout
// seragam dan tidak ditulis ulang dua kali!
// =============================================================

import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import logoImg from "../assets/logo.png";
import LogoutButton from "../components/LogoutButton";
import { useAuth } from "../context/AuthContext";

export interface DashboardNavItem {
  to: string;
  label: string;
  badge?: string;
}

interface DashboardLayoutProps {
  /** Judul panel di sidebar (misal: "Panel Cashier" atau "Panel Owner"). */
  panelTitle: string;
  /** Daftar menu navigasi sidebar. */
  navItems: DashboardNavItem[];
}

export default function DashboardLayout({
  panelTitle,
  navItems,
}: DashboardLayoutProps) {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Tutup drawer mobile saat pengguna menekan tombol Escape
  useEffect(() => {
    if (!sidebarOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  const renderNavLinks = (onNavigate?: () => void) => (
    <ul className="space-y-1">
      {navItems.map((item) => (
        <li key={item.to}>
          <NavLink
            to={item.to}
            end
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex min-h-11 items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "border-l-4 border-gold bg-mocha text-white"
                  : "text-espresso hover:bg-beige/60"
              }`
            }
          >
            <span>{item.label}</span>
            {item.badge && (
              <span className="rounded-md bg-beige px-2 py-0.5 text-[11px] font-semibold text-mocha">
                {item.badge}
              </span>
            )}
          </NavLink>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="flex min-h-dvh bg-ivory text-espresso">
      <a href="#main-content" className="skip-link">
        Langsung ke konten utama
      </a>

      {/* Sidebar Desktop (selalu terlihat di layar >= lg) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-beige bg-white lg:flex">
        <div className="border-b border-beige px-5 py-5">
          <div className="flex items-center gap-2.5">
            <img
              src={logoImg}
              alt=""
              aria-hidden="true"
              className="h-9 w-9 shrink-0 rounded-xl border border-beige bg-white object-contain p-1"
            />
            <div>
              <p className="text-base font-bold leading-tight text-espresso">
                Booking Cake
              </p>
              <p className="text-xs font-medium text-warm-gray">{panelTitle}</p>
            </div>
          </div>
        </div>

        <nav aria-label={`Navigasi ${panelTitle}`} className="flex-1 overflow-y-auto p-4">
          {renderNavLinks()}
        </nav>

        <div className="border-t border-beige p-4">
          <LogoutButton label="Keluar Akun" className="min-h-11 w-full" />
        </div>
      </aside>

      {/* Drawer Sidebar Mobile (muncul saat tombol menu ditekan di layar kecil) */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-espresso/40 backdrop-blur-[1px]"
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
          />
          <aside
            id="dashboard-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={`Menu ${panelTitle}`}
            className="relative z-10 flex w-72 max-w-[85dvw] flex-col bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-beige px-5 py-4">
              <div>
                <p className="text-base font-bold text-espresso">Booking Cake</p>
                <p className="text-xs text-warm-gray">{panelTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Tutup menu"
                className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-beige text-espresso"
              >
                <svg
                  aria-hidden="true"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <nav aria-label={`Navigasi Mobile ${panelTitle}`} className="flex-1 overflow-y-auto p-4">
              {renderNavLinks(() => setSidebarOpen(false))}
            </nav>
            <div className="border-t border-beige p-4">
              <LogoutButton
                label="Keluar Akun"
                className="min-h-11 w-full"
                onLogoutComplete={() => setSidebarOpen(false)}
              />
            </div>
          </aside>
        </div>
      )}

      {/* Kolom Kanan: Topbar + Konten Utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-beige bg-white/95 px-4 py-3.5 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-expanded={sidebarOpen}
              aria-controls="dashboard-mobile-drawer"
              aria-label="Buka menu navigasi"
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-beige text-espresso lg:hidden"
            >
              <svg
                aria-hidden="true"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <span className="text-sm font-semibold text-warm-gray">{panelTitle}</span>
          </div>

          {/* Info Pengguna yang Sedang Login + Tombol Logout */}
          {user && (
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold text-espresso">{user.full_name}</p>
                <p className="text-xs text-warm-gray">{user.email}</p>
              </div>
              <span className="rounded-full bg-beige px-3 py-1 text-xs font-semibold capitalize text-mocha">
                {user.role}
              </span>
              <LogoutButton className="px-3 py-1.5 text-xs sm:px-4 sm:py-2 sm:text-sm" />
            </div>
          )}
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
