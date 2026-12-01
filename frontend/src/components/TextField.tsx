import type { InputHTMLAttributes, ReactNode, Ref } from 'react';
import { AlertIcon } from './Icons';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
    id: string;
    label: string;
    error?: string;
    icon?: ReactNode;
    trailing?: ReactNode; // elemen di kanan input (mis. tombol lihat password)
    labelAside?: ReactNode; // elemen di kanan label (mis. "Lupa password?")
    inputRef?: Ref<HTMLInputElement>;
}

export default function TextField({
    id,
    label,
    error,
    icon,
    trailing,
    labelAside,
    inputRef,
    className = '',
    ...rest
}: Props) {
    const errorId = `${id}-error`;

    return (
        <div className={className}>
            <div className="mb-2 flex items-center justify-between gap-3">
                <label htmlFor={id} className="text-sm font-medium text-espresso">
                    {label}
                </label>
                {labelAside}
            </div>

            <div className="relative">
                {icon && (
                    <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-warm-gray">
                        {icon}
                    </span>
                )}
                <input
                    ref={inputRef}
                    id={id}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? errorId : undefined}
                    className={`h-12 w-full rounded-xl border bg-ivory/40 text-base text-espresso transition duration-200 outline-none placeholder:text-warm-gray sm:text-[15px] ${icon ? 'pl-11' : 'pl-4'
                        } ${trailing ? 'pr-12' : 'pr-4'} ${error
                            ? 'border-error focus:ring-4 focus:ring-error/15'
                            : 'border-beige hover:border-gold/70 focus:border-mocha focus:ring-4 focus:ring-gold/25'
                        }`}
                    {...rest}
                />
                {trailing && <div className="absolute top-1/2 right-1.5 -translate-y-1/2">{trailing}</div>}
            </div>

            {error && (
                <p id={errorId} className="mt-2 flex items-center gap-1.5 text-sm text-error">
                    <AlertIcon className="h-4 w-4 shrink-0" />
                    {error}
                </p>
            )}
        </div>
    );
}