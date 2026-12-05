// =============================================================
// DROPDOWN KATEGORI — filter di halaman Katalog
// =============================================================

import { useEffect, useRef, useState } from "react";
import type { Category } from "../../types/category";

interface CategoryDropdownProps {
    categories: Category[];
    selectedId: string;
    onSelect: (id: string) => void;
}

export default function CategoryDropdown({
    categories,
    selectedId,
    onSelect,
}: CategoryDropdownProps) {
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);

    const options = [{ id: "all", name: "Semua Kategori" }, ...categories];
    const selectedName = options.find((o) => o.id === selectedId)?.name ?? "Semua Kategori";

    // Tutup saat klik di luar dropdown
    useEffect(() => {
        if (!open) return;
        const handlePointerDown = (e: PointerEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener("pointerdown", handlePointerDown);
        return () => document.removeEventListener("pointerdown", handlePointerDown);
    }, [open]);

    const close = () => {
        setOpen(false);
        buttonRef.current?.focus();
    };

    return (
        <div
            ref={rootRef}
            className="relative w-3/5 sm:w-full sm:max-w-[240px]"
            onKeyDown={(e) => {
                if (e.key === "Escape" && open) close();
            }}
            onBlur={(e) => {
                // Tutup saat fokus keyboard pindah ke luar
                if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) {
                    setOpen(false);
                }
            }}
        >
            <button
                ref={buttonRef}
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                aria-expanded={open}
                aria-controls="category-menu"
                aria-label={`Filter kategori: ${selectedName}`}
                className={`flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border bg-white px-3 text-xs font-semibold text-espresso transition-colors sm:px-4 sm:text-sm ${open ? "border-mocha ring-4 ring-gold/25" : "border-beige hover:border-gold"
                    }`}
            >
                <span className="truncate">{selectedName}</span>
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`h-4 w-4 shrink-0 text-mocha transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""
                        }`}
                    aria-hidden="true"
                >
                    <path d="M6 9l6 6 6-6" />
                </svg>
            </button>

            {/* Selalu dirender agar animasi tutup juga halus */}
            <ul
                id="category-menu"
                className={`absolute top-full left-0 z-20 mt-1.5 max-h-64 w-full min-w-48 overflow-y-auto overscroll-contain rounded-2xl border border-beige bg-white p-1.5 shadow-lg transition-all duration-200 ease-out motion-reduce:transition-none ${open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-2 opacity-0"
                    }`}
            >
                {options.map((option) => {
                    const active = option.id === selectedId;
                    return (
                        <li key={option.id}>
                            <button
                                type="button"
                                onClick={() => {
                                    onSelect(option.id);
                                    close();
                                }}
                                aria-pressed={active}
                                className={`flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 text-left text-sm transition-colors ${active
                                    ? "bg-beige font-semibold text-mocha-dark"
                                    : "text-espresso hover:bg-ivory"
                                    }`}
                            >
                                <span>{option.name}</span>
                                {active && <span aria-hidden="true">✓</span>}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}