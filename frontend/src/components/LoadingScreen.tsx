// =============================================================
// LOADING SCREEN — "Layar Tunggu Sementara"
// =============================================================
//
// Komponen ini muncul sebentar saat sistem sedang mengecek apakah
// user masih punya sesi login yang valid (saat baru buka/refresh).
//
// Kenapa dibutuhkan?
// Supaya halaman tidak berkedip ke halaman Login sebelum proses
// pengecekan refresh_token di AuthContext selesai.
// =============================================================

interface LoadingScreenProps {
  message?: string;
}

export default function LoadingScreen({
  message = "Memuat halaman...",
}: LoadingScreenProps) {
  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center bg-ivory px-4 text-center"
      role="status"
      aria-live="polite"
    >
      <div
        className="h-10 w-10 animate-spin rounded-full border-4 border-beige border-t-mocha"
        aria-hidden="true"
      />
      <p className="mt-4 text-sm font-medium text-warm-gray">{message}</p>
    </div>
  );
}
