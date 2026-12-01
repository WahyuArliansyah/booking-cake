import type { CSSProperties, ReactNode } from 'react';

export type SubmitStatus = 'idle' | 'loading' | 'success';

interface Props {
    status: SubmitStatus;
    children: ReactNode;
}

// Idle    : tombol lebar penuh dengan label
// Loading : mengecil menjadi lingkaran + ring berputar
// Success : lingkaran hijau + centang yang tergambar
export default function SubmitButton({ status, children }: Props) {
    const idle = status === 'idle';

    const shape = idle ? 'w-full rounded-xl' : 'w-12 rounded-full';
    const color =
        status === 'success' ? 'bg-success' : idle ? 'bg-mocha hover:bg-mocha-dark' : 'bg-mocha';

    const layer = 'absolute inset-0 flex items-center justify-center';

    return (
        <>
            <div className="flex justify-center">
                <button
                    type="submit"
                    disabled={!idle}
                    aria-busy={status === 'loading'}
                    className={`relative h-12 overflow-hidden text-[15px] font-semibold text-ivory shadow-[0_10px_22px_-10px_rgba(96,70,50,0.6)] transition-[width,border-radius,background-color,transform] duration-500 ease-[cubic-bezier(0.65,0,0.35,1)] focus-visible:ring-4 focus-visible:ring-gold/40 focus-visible:outline-none enabled:active:scale-[0.98] disabled:cursor-default ${shape} ${color}`}
                >
                    {/* Label */}
                    <span
                        className={`${layer} whitespace-nowrap transition-all duration-300 ${idle ? 'opacity-100 delay-150' : 'scale-90 opacity-0'
                            }`}
                    >
                        {children}
                    </span>

                    {/* Ring berputar */}
                    <span
                        aria-hidden
                        className={`${layer} transition-opacity duration-300 ${status === 'loading' ? 'opacity-100 delay-200' : 'opacity-0'
                            }`}
                    >
                        <svg className="btn-spinner h-6 w-6 animate-spin" viewBox="0 0 24 24" fill="none">
                            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="2.5" />
                            <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                        </svg>
                    </span>

                    {/* Centang */}
                    <span aria-hidden className={layer}>
                        {status === 'success' && (
                            <svg
                                className="h-6 w-6"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <path
                                    d="M5 12.5l4.5 4.5L19 7.5"
                                    pathLength={1}
                                    className="draw"
                                    style={{ '--t': '0.45s' } as CSSProperties}
                                />
                            </svg>
                        )}
                    </span>
                </button>
            </div>

            {/* Pengumuman untuk pembaca layar */}
            <span className="sr-only" role="status" aria-live="polite">
                {status === 'loading' ? 'Sedang memproses' : status === 'success' ? 'Berhasil masuk' : ''}
            </span>
        </>
    );
}