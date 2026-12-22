// =============================================================
// APP.TSX — "Peta Jalan Utama Aplikasi Booking Cake"
// =============================================================
//
// File ini mengatur seluruh routing (perpindahan halaman) dan
// menghubungkan AuthProvider, Route Guard, Layout, dan Halaman.
//
// STRUKTUR RUTE SESUAI PRD:
// 1. Tamu (Belum Login)  → /login, /register, /forgot-password
//    (dilindungi GuestRoute: kalau sudah login, langsung diarahkan
//     ke dashboard sesuai rolenya).
// 2. Area Customer       → / (Homepage), /catalog, /orders (wajib login customer)
// 3. Area Cashier        → /cashier/* (hanya cashier & owner)
// 4. Area Owner          → /owner/* (hanya owner)
// =============================================================

import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import CashierLayout from "./layouts/CashierLayout";
import CustomerLayout from "./layouts/CustomerLayout";
import OwnerLayout from "./layouts/OwnerLayout";
import CashierDashboardPage from "./pages/kasir/DashboardPage";
import BookingPage from "./pages/customer/BookingPage";
import CatalogPage from "./pages/customer/CatalogPage";
import CustomCakePage from "./pages/customer/CustomCakePage";
import HomePage from "./pages/customer/HomePage";
import OrderDetailPage from "./pages/customer/OrderDetailPage";
import OrdersPage from "./pages/customer/OrdersPage";
import PaymentPage from "./pages/customer/PaymentPage";
import ProductDetailPage from "./pages/customer/ProductDetailPage";
import LoginPage from "./pages/LoginPage";
import CashiersPage from "./pages/owner/CashiersPage";
import CategoriesPage from "./pages/owner/CategoriesPage";
import CustomCakesPage from "./pages/owner/CustomCakesPage";
import OwnerDashboardPage from "./pages/owner/DashboardPage";
import ProductionCapacityPage from "./pages/owner/ProductionCapacityPage";
import ProductsPage from "./pages/owner/ProductsPage";
import ReportsPage from "./pages/owner/ReportsPage";
import SettingsPage from "./pages/owner/SettingsPage";
import StaffOrdersPage from "./pages/ManajemenPesanan";
import StaffPaymentsPage from "./pages/VerifikasiPayment";
import RegisterPage from "./pages/RegisterPage";
import GuestRoute from "./routes/GuestRoute";
import ProtectedRoute from "./routes/ProtectedRoute";
import RoleRoute from "./routes/RoleRoute";
import ProfilePage from "./pages/customer/ProfilePage";

/**
 * Placeholder sementara untuk rute Auth (/login, /register, /forgot-password)
 * sebelum halaman Auth sebenarnya dibuat di tahap berikutnya.
 */
function TempAuthPlaceholder({ title }: { title: string }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-ivory px-4">
      <div className="w-full max-w-md rounded-2xl border border-beige bg-white p-8 text-center shadow-xs">
        <span className="inline-flex rounded-full border border-gold/40 bg-ivory px-3 py-1 text-xs font-semibold text-mocha">
          Tahap Berikutnya
        </span>
        <h1 className="mt-4 text-2xl font-bold text-espresso">{title}</h1>
        <p className="mt-2 text-sm text-warm-gray">
          Halaman ini akan dibangun setelah tahap Login selesai.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-mocha px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-mocha-dark"
        >
          Kembali ke Beranda
        </Link>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* 1. Rute Khusus Tamu (Belum Login) */}
          {/* /login & /register ditangani langsung halamannya agar animasi centang selesai sebelum pindah */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<GuestRoute />}>
            <Route
              path="/forgot-password"
              element={<TempAuthPlaceholder title="Halaman Lupa Password" />}
            />
          </Route>

          {/* 2. Rute Area Customer */}
          <Route element={<CustomerLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/catalog" element={<CatalogPage />} />
            <Route path="/products/:id" element={<ProductDetailPage />} />

            {/* Rute Customer yang wajib login */}
            <Route element={<ProtectedRoute />}>
              <Route element={<RoleRoute allowedRoles={["customer"]} />}>
                <Route path="/booking" element={<BookingPage />} />
                <Route path="/custom-cake" element={<CustomCakePage />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/orders/:id" element={<OrderDetailPage />} />
                <Route path="/orders/:id/payment" element={<PaymentPage />} />
                <Route path="/profile" element={<ProfilePage />} />
              </Route>
            </Route>
          </Route>

          {/* 3. Rute Area Cashier (Bisa diakses Cashier & Owner sesuai PRD §4.3) */}
          <Route element={<ProtectedRoute />}>
            <Route element={<RoleRoute allowedRoles={["cashier", "owner"]} />}>
              <Route path="/cashier" element={<CashierLayout />}>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<CashierDashboardPage />} />
                <Route path="orders" element={<StaffOrdersPage panelMode="cashier" />} />
                <Route path="payments" element={<StaffPaymentsPage panelMode="cashier" />} />
                <Route path="*" element={<CashierDashboardPage />} />
              </Route>
            </Route>
          </Route>

          {/* 4. Rute Area Owner (Khusus Owner sesuai PRD §4.3) */}
          <Route element={<ProtectedRoute />}>
            <Route element={<RoleRoute allowedRoles={["owner"]} />}>
              <Route path="/owner" element={<OwnerLayout />}>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<OwnerDashboardPage />} />
                <Route path="categories" element={<CategoriesPage />} />
                <Route path="products" element={<ProductsPage />} />
                <Route path="capacity" element={<ProductionCapacityPage />} />
                <Route path="custom-cakes" element={<CustomCakesPage />} />
                <Route path="orders" element={<StaffOrdersPage panelMode="owner" />} />
                <Route path="payments" element={<StaffPaymentsPage panelMode="owner" />} />
                <Route path="cashiers" element={<CashiersPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="*" element={<OwnerDashboardPage />} />
              </Route>
            </Route>
          </Route>

          {/* 5. Alamat tidak dikenal -> arahkan ke Beranda */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
