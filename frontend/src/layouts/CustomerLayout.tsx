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

// import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import logoImg from "../assets/logo.png";
import LogoutButton from "../components/LogoutButton";
import { useAuth } from "../context/AuthContext";
import UserAvatar from "../components/UserAvatar";

const customerNavItems = [
  { to: "/", label: "Beranda", icon: "M3 11l9-8 9 8M5 10v10h14V10" },
  { to: "/catalog", label: "Katalog", icon: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" },
  { to: "/custom-cake", label: "Custom Kue", icon: "M12 3v3M8 10h8a2 2 0 0 1 2 2v2H6v-2a2 2 0 0 1 2-2zM4 14h16v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4z" },
  { to: "/orders", label: "Pesanan Saya", icon: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" },
];

export default function CustomerLayout() {
  const { user, isAuthenticated } = useAuth();
  const { pathname } = useLocation();
  // const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isHome = pathname === "/";
  // Halaman detail produk: /catalog/:id (atau /products/:id)
  const isProductDetail = /^\/(catalog|products)\/[^/]+$/.test(pathname);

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
                <NavLink
                  to="/profile"
                  aria-label="Profil saya"
                  className={({ isActive }) =>
                    `flex min-h-10 items-center gap-2.5 rounded-full border py-1 pl-1 pr-3.5 text-sm font-medium transition-colors ${isActive ? "border-mocha bg-beige/60" : "border-beige hover:bg-beige/50"
                    }`
                  }
                >
                  <UserAvatar name={user.full_name} url={user.avatar_url} className="h-8 w-8 text-xs" />
                  <span className="max-w-[140px] truncate">{user.full_name}</span>
                </NavLink>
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
          {/* Aksi Pengguna (Mobile) */}
          <div className="md:hidden">
            {isAuthenticated && user ? (
              <div className="flex items-center gap-2">
                <LogoutButton />
              </div>
            ) : (
              <Link
                to="/login"
                aria-label="Masuk"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-beige text-mocha"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
                  <path d="M15 3h4v18h-4M10 17l5-5-5-5M15 12H3" />
                </svg>
              </Link>
            )}
          </div>
        </div>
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
      {!isProductDetail && (
        <footer className="border-t border-beige bg-white/70 pt-5 pb-28 text-center text-xs text-warm-gray md:pb-5">
          <p>Booking Cake &middot; Modern Luxury Patisserie</p>
        </footer>
      )}

      {/* Navigasi Bawah Mengambang (Mobile) */}
      {!isProductDetail && (
        <nav
          aria-label="Navigasi Pelanggan Mobile"
          className="fixed inset-x-5 bottom-[calc(0.8rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-sm rounded-3xl border border-mocha/60 bg-white/30 p-2 shadow-lg backdrop-blur-xs md:hidden"
        >
          <ul className="flex items-center justify-around">
            {customerNavItems.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === "/"}
                  aria-label={item.label}
                  className={({ isActive }) =>
                    `flex h-11 w-14 items-center justify-center rounded-2xl transition duration-500 ease-out [-webkit-tap-highlight-color:transparent] active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 ${isActive
                      ? "bg-mocha text-ivory"
                      : "text-warm-gray-dark hover:bg-beige/60 hover:text-mocha"
                    }`
                  }
                >
                  {({ isActive }) => (
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1.8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className={`h-6 w-6 transition-transform duration-200 ease-out motion-reduce:transition-none ${isActive ? "scale-110" : "scale-100"
                        }`}
                    >
                      <path d={item.icon} />
                    </svg>
                  )}
                </NavLink>
              </li>
            ))}
            <li>
              <NavLink
                to={isAuthenticated && user ? "/profile" : "/login"}
                aria-label={isAuthenticated && user ? "Profil saya" : "Masuk"}
                className={({ isActive }) =>
                  `flex h-11 w-12 items-center justify-center rounded-2xl transition duration-500 ease-out [-webkit-tap-highlight-color:transparent] active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 ${isActive
                    ? "bg-mocha text-ivory"
                    : "text-warm-gray-dark hover:bg-beige/60 hover:text-mocha"
                  }`
                }
              >
                {isAuthenticated && user ? (
                  <UserAvatar
                    name={user.full_name}
                    url={user.avatar_url}
                    className="h-7 w-7 text-[11px]"
                  />
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
                    <circle cx="12" cy="8.5" r="3.5" />
                    <path d="M5.5 19.5a6.5 6.5 0 0 1 13 0" />
                  </svg>
                )}
              </NavLink>
            </li>
          </ul>
        </nav>
      )}
    </div>
  );
}