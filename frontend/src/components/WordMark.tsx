import logoImg from '../assets/logo.png';

interface Props {
    tone?: 'light' | 'dark';
    className?: string;
}

export default function Wordmark({ tone = 'dark', className = '' }: Props) {
    const light = tone === 'light';
    return (
        <div className={`flex items-center gap-3 ${className}`}>
            <span
                className={`grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl border p-1 ${
                    light ? 'border-gold/60 bg-ivory' : 'border-beige bg-white'
                }`}
            >
                <img
                    src={logoImg}
                    alt=""
                    aria-hidden="true"
                    className="h-full w-full object-contain"
                />
            </span>
            <span
                className={`text-lg font-semibold tracking-tight ${light ? 'text-ivory' : 'text-espresso'}`}
            >
                Booking Cake
            </span>
        </div>
    );
}