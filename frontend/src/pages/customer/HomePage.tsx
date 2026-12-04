// =============================================================
// HOMEPAGE CUSTOMER — PRD §10.1 & §23.8
// REDESIGN — Modern Luxury Patisserie (Etalase Editorial)
// Logic, state, API, auth redirect, warna: sesuai PRD.
// =============================================================

import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { getActiveProductsApi } from "../../api/product-api";
import BrandCake from "../../components/BrandCake";
import ProductCard from "../../components/customer/ProductCard";
import LoadingScreen from "../../components/LoadingScreen";
import { useAuth } from "../../context/AuthContext";
import { getDefaultRouteByRole } from "../../routes/roleRedirect";
import type { Product } from "../../types/product";
import { getPrimaryImageUrl } from "../../utils/product-helpers";

const orderingSteps = [
  {
    step: "01",
    title: "Pilih Produk & Jenis Pesanan",
    desc: "Pilih kue Ready Stock yang siap diambil, Pre-order sesuai tanggal pilihan Anda, atau ajukan Custom Cake.",
  },
  {
    step: "02",
    title: "Tentukan Jadwal Pengambilan",
    desc: "Pilih tanggal dan slot waktu pengambilan di toko sesuai ketersediaan kapasitas produksi.",
  },
  {
    step: "03",
    title: "Bayar DP 50% & Pantau Status",
    desc: "Amankan pesanan cukup dengan DP 50%, lalu pantau status hingga kue siap diambil.",
  },
];

const serviceHighlights = [
  "Ready Stock",
  "Pre-order",
  "Custom Cake",
  "DP 50%",
  "Ambil Sesuai Jadwal",
];

// Produk dengan created_at paling baru. Jika field itu tidak dikirim API,
// produk pertama dari respons yang dipakai.
function getNewestProduct(products: Product[]): Product | null {
  const createdAt = (product: Product) =>
    Date.parse((product as Product & { created_at?: string }).created_at ?? "") || 0;
  return [...products].sort((a, b) => createdAt(b) - createdAt(a))[0] ?? null;
}

export default function HomePage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [newestProduct, setNewestProduct] = useState<Product | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadFeatured = async () => {
      try {
        const { data } = await getActiveProductsApi();
        if (!cancelled) {
          setFeaturedProducts((data.data ?? []).slice(0, 4));
          setNewestProduct(getNewestProduct(data.data ?? []));
        }
      } catch {
        if (!cancelled) setFeaturedProducts([]);
      } finally {
        if (!cancelled) setLoadingProducts(false);
      }
    };
    void loadFeatured();
    return () => {
      cancelled = true;
    };
  }, []);

  if (isLoading) {
    return <LoadingScreen message="Memeriksa sesi login Anda..." />;
  }

  if (user && (user.role === "owner" || user.role === "cashier")) {
    return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
  }

  const newestImageUrl = newestProduct ? getPrimaryImageUrl(newestProduct) : null;

  // Kelas tombol & judul yang dipakai berulang
  const buttonBase =
    "inline-flex min-h-12 items-center justify-center gap-3 rounded-sm px-7 py-3 text-sm font-semibold transition-colors";
  const secondaryButton = `${buttonBase} border border-mocha/40 text-espresso hover:border-mocha hover:bg-beige/50`;
  const sectionTitle =
    "font-serif text-4xl font-medium leading-[1.08] tracking-[-0.01em] sm:text-5xl";
  const container = "mx-auto max-w-6xl px-5 sm:px-8 lg:px-6";

  return (
    <div className="overflow-x-clip bg-ivory lining-nums text-espresso">
      {/* ================================================================
          A. HERO — Teks editorial + etalase lengkung
          ================================================================ */}
      <section className="relative border-b border-beige">
        {/* Tanda vertikal (hanya layar sangat lebar) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 hidden w-14 items-center justify-center border-r border-beige min-[1320px]:flex"
        >
          <span
            className="text-xs tracking-[0.12em] text-warm-gray-dark"
            style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
          >
            Booking Cake &middot; Est. 2026
          </span>
        </div>

        <div className={`${container} grid gap-12 pt-3 pb-12 sm:py-16 lg:grid-cols-12 lg:items-center lg:gap-14 lg:py-20`}>
          <div className="min-w-0 lg:col-span-7">
            <h1
              className="max-w-2xl break-words font-serif font-medium leading-[1.02] tracking-[-0.015em]"
              style={{
                fontSize: "clamp(2.75rem, 1.5rem + 4.4vw, 4.75rem)",
                textWrap: "balance",
              }}
            >
              {isAuthenticated && user ? (
                <>
                  Selamat datang kembali,
                  <br />
                  <span className="italic text-mocha">{user.full_name}.</span>
                </>
              ) : (
                <>Kue istimewa yang diambil tepat pada waktunya.</>
              )}
            </h1>

            <p
              className="mt-6 max-w-lg text-base leading-[1.8] text-warm-gray-dark"
              style={{ textWrap: "pretty" }}
            >
              Cek stok Ready Stock secara langsung, pesan Pre-order untuk acara
              spesial, atau ajukan Custom Cake dengan desain impian Anda. Cukup{" "}
              <strong className="font-semibold text-espresso">DP 50%</strong> untuk
              mengamankan pesanan.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                to="/catalog"
                className={`${buttonBase} bg-mocha text-ivory hover:bg-mocha-dark`}
              >
                Jelajahi Katalog
                <ArrowIcon />
              </Link>
              {!isAuthenticated ? (
                <Link to="/login" className={secondaryButton}>
                  Masuk / Daftar
                </Link>
              ) : (
                <Link to="/orders" className={secondaryButton}>
                  Lihat Pesanan
                </Link>
              )}
            </div>

            {/* Informasi layanan */}
            <dl className="mt-12 grid max-w-xl grid-cols-3 gap-3 border-t border-mocha/25 pt-5 sm:gap-6">
              {[
                { k: "Ready Stock", v: "Realtime" },
                { k: "Pre-order", v: "Terjadwal" },
                { k: "Custom Cake", v: "By Request" },
              ].map((item) => (
                <div key={item.k}>
                  <dt className="text-xs text-warm-gray-dark">{item.k}</dt>
                  <dd className="mt-1 font-serif text-xl font-semibold italic text-mocha sm:text-2xl">
                    {item.v}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Etalase lengkung: foto produk terbaru, BrandCake sebagai cadangan */}
          <div className="mx-auto w-full max-w-[21rem] sm:max-w-sm lg:col-span-5 lg:max-w-none">
            <div className="rounded-t-full border border-gold p-2">
              <div className="aspect-[4/5] overflow-hidden rounded-t-full bg-mocha-dark">
                {loadingProducts ? (
                  <div className="h-full w-full bg-mocha motion-safe:animate-pulse" />
                ) : newestImageUrl ? (
                  <div className="relative h-full">
                    {/* Latar: foto yang sama, diburamkan untuk mengisi bingkai */}
                    <img
                      src={newestImageUrl}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full scale-125 object-cover blur-2xl "
                    />
                    {/* Foto utuh; padding menjaga sudutnya tidak terpotong lengkungan */}
                    <div className="absolute inset-0 flex items-center justify-center px-[8%] pt-[26%] pb-[8%]">
                      <img
                        src={newestImageUrl}
                        alt={newestProduct?.name ?? ""}
                        className="block max-h-full min-h-0 max-w-full min-w-0 rounded-t-[30%] rounded-b-xl"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full items-end px-5 pb-6 sm:px-8">
                    <BrandCake className="block h-auto w-full" />
                  </div>
                )}
              </div>
            </div>
            <p className="mt-4 break-words text-center font-serif text-xl italic text-mocha">
              New Cake{newestProduct ? ` (${newestProduct.name})` : ""}
            </p>
          </div>
        </div>
      </section>

      {/* ================================================================
          B. INFORMASI LAYANAN
          ================================================================ */}
      <div className="border-b border-beige bg-beige/45">
        <ul
          className={`${container} grid grid-cols-[auto_auto] justify-between gap-x-3 gap-y-2 py-5 font-serif text-lg font-semibold text-mocha-dark sm:grid-cols-3 sm:justify-normal lg:flex lg:items-center lg:justify-between`}
        >
          {serviceHighlights.map((label) => (
            <li key={label} className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 shrink-0 rotate-45 bg-gold" aria-hidden="true" />
              {label}
            </li>
          ))}
          <li className="italic lg:border-l lg:border-mocha/25 lg:pl-8">Booking Cake</li>
        </ul>
      </div>

      {/* ================================================================
          C. PRODUK UNGGULAN
          ================================================================ */}
      <section
        aria-labelledby="featured-heading"
        className={`${container} py-16 sm:py-20 lg:py-28`}
      >
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div>
            <h2 id="featured-heading" className={sectionTitle}>
              Produk Terbaru
            </h2>
            <p className="mt-3 text-sm text-warm-gray-dark">
              Pilihan Patisserie &middot; Vol. 01
            </p>
          </div>
          <Link
            to="/catalog"
            className="group inline-flex min-h-11 items-center gap-3 border-b border-gold text-sm font-semibold transition-colors hover:border-mocha hover:text-mocha"
          >
            Semua Katalog
            <ArrowIcon />
          </Link>
        </div>

        {loadingProducts ? (
          <div
            className="mt-10 grid gap-y-8 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-12 lg:mt-14 lg:grid-cols-4"
            role="status"
            aria-label="Memuat produk terbaru"
          >
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="grid grid-cols-[7.5rem_1fr] gap-4 motion-safe:animate-pulse sm:block"
              >
                <div className="aspect-[4/5] bg-beige/70" />
                <div className="space-y-3 pt-1 sm:mt-4">
                  <div className="h-3 w-1/3 bg-beige/70" />
                  <div className="h-5 w-3/4 bg-beige/70" />
                  <div className="h-3 w-full bg-beige/70" />
                </div>
              </div>
            ))}
          </div>
        ) : featuredProducts.length === 0 ? (
          <div className="mt-10 border-y border-mocha/25 py-16 lg:mt-14">
            <p className="font-serif text-3xl font-medium italic text-mocha">
              Katalog Segera Hadir
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-warm-gray-dark">
              Produk aktif yang ditambahkan oleh Owner akan muncul otomatis di sini.
            </p>
          </div>
        ) : (
          <div className="mt-10 grid gap-y-8 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-12 lg:mt-14 lg:grid-cols-4">
            {featuredProducts.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                variant="editorial"
                index={index}
              />
            ))}
          </div>
        )}
      </section>

      {/* ================================================================
          D. CARA PEMESANAN
          ================================================================ */}
      <section
        aria-labelledby="how-to-order-heading"
        className="border-t border-beige bg-beige/45"
      >
        <div className={`${container} grid gap-10 py-16 sm:py-20 lg:grid-cols-12 lg:gap-14 lg:py-28`}>
          <div className="lg:col-span-5">
            <p className="text-sm font-semibold text-mocha">Mudah &amp; Terjadwal</p>
            <h2
              id="how-to-order-heading"
              className={`${sectionTitle} mt-3`}
              style={{ textWrap: "balance" }}
            >
              Cara Pemesanan di Booking Cake.
            </h2>
            <p
              className="mt-5 max-w-xs text-base leading-[1.75] text-mocha-dark"
              style={{ textWrap: "pretty" }}
            >
              Tiga langkah sederhana dari memilih kue hingga siap diambil di toko.
            </p>
          </div>

          <ol className="border-t border-mocha/30 lg:col-span-7">
            {orderingSteps.map((item) => (
              <li
                key={item.step}
                className="grid grid-cols-[3.5rem_1fr] gap-4 border-b border-mocha/30 py-8 sm:grid-cols-[6rem_1fr] sm:gap-6"
              >
                <span
                  className="font-serif text-4xl font-medium italic leading-none text-mocha sm:text-6xl"
                  aria-hidden="true"
                >
                  {item.step}
                </span>
                <div>
                  <h3 className="font-serif text-2xl font-semibold leading-tight sm:text-[1.75rem]">
                    {item.title}
                  </h3>
                  <p
                    className="mt-3 max-w-md text-[0.95rem] leading-[1.75] text-mocha-dark"
                    style={{ textWrap: "pretty" }}
                  >
                    {item.desc}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ================================================================
          E. MANIFESTO
          ================================================================ */}
      <section className="border-t border-beige">
        <div className={`${container} grid gap-6 py-20 sm:py-24 lg:grid-cols-12 lg:gap-14 lg:py-32`}>
          <p className="font-serif text-2xl italic text-mocha lg:col-span-3 lg:pt-2">
            Manifesto
          </p>
          <figure className="lg:col-span-9">
            <blockquote
              className="max-w-3xl font-serif text-[1.75rem] font-medium leading-[1.35] sm:text-4xl sm:leading-[1.3] lg:text-[2.75rem]"
              style={{ textWrap: "pretty" }}
            >
              &ldquo;Setiap kue dipanggang segar di dapur kami. Dengan sistem
              pemesanan terjadwal, Anda memastikan kue favorit selalu tersedia
              saat dibutuhkan&mdash;tanpa antre, tanpa kecewa.&rdquo;
            </blockquote>
            <figcaption className="mt-8 flex items-center gap-3 text-sm text-warm-gray-dark">
              <span className="h-px w-10 bg-gold" aria-hidden="true" />
              Dapur Booking Cake
            </figcaption>
          </figure>
        </div>
      </section>

      {/* ================================================================
          F. CTA
          ================================================================ */}
      <section className="bg-espresso text-ivory">
        <div className={`${container} grid gap-10 py-16 sm:py-20 lg:grid-cols-12 lg:items-end lg:py-24`}>
          <div className="lg:col-span-8">
            <p className="text-sm font-semibold text-gold">Siap Memesan?</p>
            <h2
              className="mt-4 max-w-2xl font-serif text-[2.5rem] font-medium leading-[1.08] sm:text-6xl"
              style={{ textWrap: "balance" }}
            >
              Kue impian Anda hanya satu klik lagi.
            </h2>
            <p
              className="mt-5 max-w-md text-base leading-[1.75] text-ivory/80"
              style={{ textWrap: "pretty" }}
            >
              Mulai dari Ready Stock, Pre-order, hingga Custom Cake&mdash;semuanya
              bisa diatur dari sini.
            </p>
          </div>
          <div className="flex lg:col-span-4 lg:justify-end">
            <Link
              to="/catalog"
              className={`${buttonBase} min-h-14 w-full bg-gold text-espresso hover:bg-ivory focus-visible:outline-ivory sm:w-auto sm:px-10`}
            >
              Pesan Sekarang
              <ArrowIcon />
            </Link>
          </div>
        </div>
      </section>

      {/* ================================================================
          G. INFORMASI PENUTUP
          ================================================================ */}
      <div className="bg-ivory">
        <div className={`${container} flex flex-col gap-2 py-8 sm:flex-row sm:items-baseline sm:justify-between`}>
          <p className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
            <span className="font-serif text-2xl font-semibold">Booking Cake</span>
          </p>
          <p className="font-serif text-lg italic text-mocha">Est. 2026</p>
        </div>
      </div>
    </div>
  );
}

function ArrowIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}