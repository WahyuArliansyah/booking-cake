// =============================================================
// KARTU PRODUK HOMEPAGE — ringkas, menuju halaman detail
// =============================================================

import { Link } from "react-router-dom";
import type { Product } from "../../types/product";
import {
    formatRupiah,
    getCategoryName,
    getPrimaryImageUrl,
    getTotalReadyStock,
} from "../../utils/product-helpers";

export default function HomeProductCard({ product }: { product: Product }) {
    const imageUrl = getPrimaryImageUrl(product);
    const detailUrl = `/products/${product.id}`;

    // "Mulai dari" = harga dasar + tambahan varian aktif yang termurah
    const additions = (product.product_variants ?? [])
        .filter((v) => v.is_active)
        .map((v) => Number(v.additional_price));
    const startingPrice =
        Number(product.base_price) + (additions.length ? Math.min(...additions) : 0);

    const availability =
        [
            getTotalReadyStock(product) > 0 ? "Ready Stock" : null,
            product.is_preorder_available ? "Bisa Pre-order" : null,
        ]
            .filter(Boolean)
            .join(" · ") || "Stok habis";

    return (
        <article className="group flex h-full min-w-0 flex-col">
            {/* Foto: lega, berlatar lembut, tombol muncul saat hover */}
            <div className="relative">
                {/* tabIndex -1: pengguna keyboard cukup lewat tombol "Lihat Detail" */}
                <Link
                    to={detailUrl}
                    tabIndex={-1}
                    className="flex aspect-[4/5] items-center justify-center overflow-hidden rounded-xl bg-beige/55 p-5"
                >
                    {imageUrl ? (
                        <img
                            src={imageUrl}
                            alt={product.name}
                            loading="lazy"
                            className="max-h-full min-h-0 max-w-full min-w-0 rounded-lg transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.04]"
                        />
                    ) : (
                        <span className="font-serif text-lg italic text-mocha">Foto segera hadir</span>
                    )}
                </Link>

                {/* Layar sentuh tidak punya hover, jadi tombol selalu tampil di sana */}
                <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center transition duration-200 [@media(hover:hover)]:translate-y-1 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:translate-y-0 [@media(hover:hover)]:group-focus-within:opacity-100">
                    <Link
                        to={detailUrl}
                        aria-label={`Lihat detail ${product.name}`}
                        className="pointer-events-auto inline-flex h-9 items-center justify-center rounded-full bg-mocha px-5 text-xs font-semibold text-ivory transition-colors hover:bg-mocha-dark"
                    >
                        Lihat Detail
                    </Link>
                </div>
            </div>

            <p className="mt-4 text-xs font-semibold text-mocha">{getCategoryName(product)}</p>
            <h3 className="mt-1 line-clamp-2 font-serif text-[1.375rem] font-semibold leading-[1.15]">
                {product.name}
            </h3>
            <div className="mt-auto pt-3">
                <p className="text-xs text-warm-gray-dark">Mulai dari</p>
                <p className="text-lg font-bold tabular-nums text-espresso">
                    {formatRupiah(startingPrice)}
                </p>
                <p className="mt-2 border-t border-mocha/20 pt-2 text-xs text-warm-gray-dark">
                    {availability}
                </p>
            </div>
        </article>
    );
}