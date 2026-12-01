interface IconProps {
    className?: string;
}

const base = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
};

export const MailIcon = ({ className }: IconProps) => (
    <svg {...base} className={className}>
        <rect x="3" y="5" width="18" height="14" rx="3" />
        <path d="m4 8 8 5.5L20 8" />
    </svg>
);

export const LockIcon = ({ className }: IconProps) => (
    <svg {...base} className={className}>
        <rect x="4.5" y="10.5" width="15" height="10" rx="3" />
        <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </svg>
);

export const EyeIcon = ({ className }: IconProps) => (
    <svg {...base} className={className}>
        <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
        <circle cx="12" cy="12" r="3" />
    </svg>
);

export const EyeOffIcon = ({ className }: IconProps) => (
    <svg {...base} className={className}>
        <path d="M3 3l18 18" />
        <path d="M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.8M6.5 7.3A15.6 15.6 0 0 0 2.5 12S6 18.5 12 18.5c1.5 0 2.8-.4 4-1" />
        <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
);

export const AlertIcon = ({ className }: IconProps) => (
    <svg {...base} className={className}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5v5.5M12 16.4v.1" />
    </svg>
);

export const UserIcon = ({ className }: IconProps) => (
    <svg {...base} className={className}>
        <circle cx="12" cy="8.5" r="3.5" />
        <path d="M5.5 19.5a6.5 6.5 0 0 1 13 0" />
    </svg>
);

export const PhoneIcon = ({ className }: IconProps) => (
    <svg {...base} className={className}>
        <path d="M6.5 4.5h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 4.5 6.7a2 2 0 0 1 2-2.2Z" />
    </svg>
);

export const CheckCircleIcon = ({ className }: IconProps) => (
    <svg {...base} className={className}>
        <circle cx="12" cy="12" r="9" />
        <path d="m8.5 12.5 2.5 2.5 4.5-5" />
    </svg>
);

export const ArrowLeftIcon = ({ className }: IconProps) => (
    <svg {...base} className={className}>
        <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
);