import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import LogoutButton from "../components/LogoutButton";
import UserAvatar from "../components/UserAvatar";
import { useAuth } from "../context/AuthContext";

const customerNavItems = [
  { to: "/", label: "Beranda", icon: "M3 11l9-8 9 8M5 10v10h14V10" },
  { to: "/catalog", label: "Katalog", icon: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" },
  { to: "/custom-cake", label: "Custom Kue", icon: "M12 3v3M8 10h8a2 2 0 0 1 2 2v2H6v-2a2 2 0 0 1 2-2zM4 14h16v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4z" },
  { to: "/orders", label: "Pesanan Saya", icon: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" },
];

const pill =
  "inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold focus-visible:outline-ivory!";
const logoutStyle =
  "min-h-11 rounded-full! border-gold! bg-transparent! text-ivory! hover:bg-white/10! focus-visible:outline-ivory!";

const bottomItem = ({ isActive }: { isActive: boolean }) =>
  `flex h-11 w-12 items-center justify-center rounded-2xl transition active:scale-95 motion-reduce:transition-none ${isActive ? "bg-espresso text-white" : "text-espresso hover:bg-beige/60"
  }`;

export default function CustomerLayout() {
  const { user, isAuthenticated } = useAuth();
  const { pathname } = useLocation();
  const loggedIn = isAuthenticated && user;
  const isHome = pathname === "/";
  const isProductDetail = /^\/(catalog|products)\/[^/]+$/.test(pathname);

  return (
    <div className="flex min-h-dvh flex-col bg-ivory text-espresso">
      <a href="#main-content" className="skip-link">
        Langsung ke konten utama
      </a>

      {/* Navbar Atas */}
      <header className="sticky top-0 z-30 bg-espresso text-ivory border-b border-gold/25">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-4 px-6 md:h-20">
          <Link to="/" className="shrink-0 font-serif text-2xl font-semibold focus-visible:outline-ivory! lg:text-[1.75rem]">
            Booking Cake
          </Link>

          <nav aria-label="Navigasi Pelanggan" className="hidden gap-4 md:flex lg:gap-8">
            {customerNavItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `whitespace-nowrap border-b-2 py-2 text-sm transition-colors hover:text-gold focus-visible:outline-ivory! ${isActive ? "border-gold" : "border-transparent"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-3">
            {loggedIn ? (
              <>
                {(user.role === "owner" || user.role === "cashier") && (
                  <Link to={`/${user.role}/dashboard`} className={`${pill} hidden! border border-gold lg:inline-flex!`}>
                    Dashboard
                  </Link>
                )}
                <Link to="/profile" aria-label={`Profil ${user.full_name}`} className="hidden items-center gap-2 text-sm focus-visible:outline-ivory! md:flex">
                  <UserAvatar name={user.full_name} url={user.avatar_url} className="h-9 w-9 text-xs" />
                  <span className="hidden max-w-[140px] truncate xl:inline">{user.full_name}</span>
                </Link>
                <LogoutButton className={logoutStyle} />
              </>
            ) : (
              <Link to="/login" className={`${pill} bg-ivory text-espresso hover:bg-beige`}>
                Masuk
              </Link>
            )}
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className={
          isHome
            ? "w-full flex-1 pb-28 md:pb-0"
            : `mx-auto w-full max-w-6xl flex-1 px-4 pt-8 sm:px-6 ${isProductDetail ? "pb-8" : "pb-28 md:pb-8"}`
        }
      >
        <Outlet />
      </main>

      {/* Navigasi Bawah Mengambang (Mobile) */}
      {!isProductDetail && (
        <nav
          aria-label="Navigasi Pelanggan Mobile"
          className="fixed inset-x-5 bottom-[calc(0.8rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-sm rounded-3xl border-1 border-mocha bg-white/60 backdrop-blur-md p-2 shadow-lg md:hidden"
        >
          <ul className="flex items-center justify-around">
            {customerNavItems.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.to === "/"} aria-label={item.label} className={bottomItem}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
                    <path d={item.icon} />
                  </svg>
                </NavLink>
              </li>
            ))}
            <li>
              <NavLink to={loggedIn ? "/profile" : "/login"} aria-label={loggedIn ? "Profil saya" : "Masuk"} className={bottomItem}>
                {loggedIn ? (
                  <UserAvatar name={user.full_name} url={user.avatar_url} className="h-7 w-7 text-[11px]" />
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