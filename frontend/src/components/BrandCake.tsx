import type { CSSProperties } from 'react';

// Ilustrasi kue garis emas yang "tergambar" sekali saat halaman dibuka.
function Line({
    d,
    delay,
    duration = '1.6s',
    className = '',
}: {
    d: string;
    delay: string;
    duration?: string;
    className?: string;
}) {
    return (
        <path
            d={d}
            pathLength={1}
            className={`draw ${className}`}
            style={{ '--d': delay, '--t': duration } as CSSProperties}
        />
    );
}

const scallops = (startX: number, y: number, count: number, w: number, depth: number) =>
    `M${startX} ${y} ` +
    Array.from({ length: count }, () => `q${w / 2} ${depth} ${w} 0`).join(' ');

const pearl = (cx: number, cy: number, r: number) =>
    `M${cx - r} ${cy} a${r} ${r} 0 1 1 ${r * 2} 0 a${r} ${r} 0 1 1 ${-r * 2} 0`;

export default function BrandCake({ className = '' }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 400 440"
            className={className}
            fill="none"
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
        >
            <g className="stroke-gold">
                {/* Lengkung jendela patisserie */}
                <Line d="M40 430 V225 A160 160 0 0 1 360 225 V430" delay="0s" duration="2s" className="opacity-40" />

                {/* Piring kue */}
                <Line d="M60 360 H340" delay="0.3s" />
                <Line d="M60 360 C60 380 120 390 200 390 C280 390 340 380 340 360" delay="0.4s" />
                <Line d="M200 390 V408 M146 414 H254" delay="0.6s" />

                {/* Tiga tingkat */}
                <Line d="M90 360 V291 Q90 275 106 275 H294 Q310 275 310 291 V360" delay="0.6s" />
                <Line d="M120 275 V221 Q120 205 136 205 H264 Q280 205 280 221 V275" delay="0.9s" />
                <Line d="M150 205 V164 Q150 148 166 148 H234 Q250 148 250 164 V205" delay="1.2s" />

                {/* Krim yang meleleh */}
                <Line d={scallops(90, 293, 8, 27.5, 20)} delay="1.1s" />
                <Line d={scallops(120, 222, 8, 20, 16)} delay="1.4s" />
                <Line d={scallops(150, 164, 5, 20, 16)} delay="1.6s" />

                {/* Mutiara hias */}
                <Line
                    d={[110, 140, 170, 200, 230, 260, 290].map((x) => pearl(x, 340, 3.5)).join(' ')}
                    delay="1.6s"
                    duration="1.2s"
                />

                {/* Beri */}
                <Line d={`${pearl(172, 142, 6)} ${pearl(228, 142, 6)}`} delay="1.8s" duration="1s" />

                {/* Lilin */}
                <Line d="M196 148 V116 H204 V148 M200 116 V110" delay="1.9s" duration="0.9s" />
            </g>

            {/* Api lilin: satu-satunya elemen berisi warna */}
            <path
                className="flame fill-gold stroke-none"
                d="M200 84 C209 94 210 104 200 110 C190 104 191 94 200 84 Z"
            />
        </svg>
    );
}