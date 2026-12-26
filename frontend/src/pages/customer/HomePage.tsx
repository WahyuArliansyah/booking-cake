import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { getActiveProductsApi } from "../../api/product-api";
import heroCake from "../../assets/kue-piring.png";
import storeImg from "../../assets/toko.jpg";
import kitchenImg from "../../assets/dapur.png";
import ProductCard from "../../components/customer/ProductCard";
import LoadingScreen from "../../components/LoadingScreen";
import { useAuth } from "../../context/AuthContext";
import { getDefaultRouteByRole } from "../../routes/roleRedirect";
import type { Product } from "../../types/product";

const services = [
  { label: "Ready Stock", icon: "M5 11h14v9H5zM12 4v7M9 7h6" },
  { label: "Pre-order", icon: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5" },
  { label: "Custom Cake", icon: "M4 20l4-1L19 8l-3-3L5 16zM13 8l3 3" },
  { label: "Ambil Terjadwal", icon: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l4 2" },
];

const buttonBase =
  "inline-flex min-h-12 items-center justify-center rounded-full text-center font-bold transition-colors";
const heroButton = `${buttonBase} whitespace-nowrap px-3 text-xs sm:px-7 sm:text-sm`;
const container = "mx-auto max-w-6xl px-6";

export default function HomePage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const { data } = await getActiveProductsApi();
        if (!cancelled) setProducts((data.data ?? []).slice(0, 3));
      } catch {
        if (!cancelled) setProducts([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (isLoading) return <LoadingScreen message="Memeriksa sesi login Anda..." />;
  if (user && (user.role === "owner" || user.role === "cashier")) {
    return <Navigate to={getDefaultRouteByRole(user.role)} replace />;
  }

  return (
    <div className="bg-ivory text-espresso">
      <section className="bg-espresso text-ivory">
        <div className={`${container} grid min-h-[calc(100dvh-68px)] content-evenly items-center gap-3 pt-3 pb-24 lg:min-h-[500px] lg:content-center lg:gap-6 lg:py-10 lg:grid-cols-2`}>
          <div className="contents lg:block">
            <div>
              <h1 className="text-balance font-serif text-[clamp(1.75rem,7.8vw,2.5rem)] lg:text-7xl font-semibold leading-[1.05] lg:text-7xl lg:leading-none">
                Kue istimewa yang diambil tepat pada waktunya.
              </h1>
              <p className="mt-3 text-sm sm:text-base lg:mt-5 max-w-md leading-relaxed text-beige">
                Ready Stock, Pre-order, dan Custom Cake. Amankan pesanan dengan DP 50%.
              </p>
            </div>
            <div className="order-last grid grid-cols-2 gap-2.5 sm:flex sm:flex-row sm:gap-3 lg:mt-8">
              <Link to="/catalog" className={`${heroButton} bg-ivory text-espresso hover:bg-beige`}>
                Jelajahi Katalog
              </Link>
              <Link
                to={isAuthenticated ? "/orders" : "/custom-cake"}
                className={`${heroButton} border border-gold hover:bg-white/10`}
              >
                {isAuthenticated ? "Lihat Pesanan" : "Custom Kue"}
              </Link>
            </div>
          </div>
          <img src={heroCake} alt="Kue mousse cokelat di atas piring keramik" className="mx-auto h-[31dvh] min-h-[160px] max-h-[280px] w-auto object-contain lg:h-auto lg:max-h-none lg:w-full lg:max-w-[540px]" />
        </div>
      </section>

      <ul className={`${container} grid grid-cols-2 gap-y-6 py-8 md:grid-cols-4 md:divide-x md:divide-beige`}>
        {services.map((item) => (
          <li key={item.label} className="flex flex-col items-center gap-2 font-serif text-lg font-semibold md:text-xl">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-8 w-8 text-mocha" aria-hidden="true">
              <path d={item.icon} />
            </svg>
            {item.label}
          </li>
        ))}
      </ul>

      <section aria-labelledby="latest" className={`${container} grid gap-8 py-6 lg:grid-cols-[300px_1fr] lg:items-center`}>
        <img src={storeImg} alt="Etalase toko" className="h-[300px] w-full rounded-t-full object-cover lg:h-[440px]" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="latest" className="font-serif text-4xl font-semibold lg:text-[3.25rem]">Produk Terbaru</h2>
            <Link to="/catalog" className="inline-flex min-h-11 items-center border-b border-gold text-sm font-bold text-mocha">
              Semua katalog
            </Link>
          </div>
          {loading ? (
            <p role="status" className="mt-6 text-warm-gray-dark">Memuat produk…</p>
          ) : products.length === 0 ? (
            <p className="mt-6 font-serif text-2xl italic text-mocha">Katalog Segera Hadir</p>
          ) : (
            <div className="mt-6 grid gap-3 sm:grid-cols-3 sm:gap-4">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} variant="editorial" />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className={`${container} py-6`}>
        <div className="flex flex-col-reverse overflow-hidden rounded-2xl bg-espresso text-ivory md:h-[400px] md:flex-row md:items-center md:justify-between">
          <div className="p-6 md:p-10">
            <h2 className="max-w-md text-balance font-serif text-4xl font-semibold italic leading-tight md:text-5xl">
              Dipanggang segar, siap saat dibutuhkan.
            </h2>
            <Link to="/catalog" className={`${buttonBase} mt-6 bg-gold px-7 text-sm text-espresso hover:bg-ivory`}>
              Pesan Sekarang
            </Link>
          </div>
          <div className="relative h-[300px] md:h-full md:w-1/2">
            <img src={kitchenImg} alt="Gula halus diayak di atas pastry" loading="lazy" className="h-full w-full object-cover object-[50%_40%]" />
            <div aria-hidden="true" className="absolute inset-y-0 left-0 hidden w-44 bg-linear-to-r from-espresso to-transparent md:block" />
          </div>
        </div>
      </section>
    </div>
  );
}