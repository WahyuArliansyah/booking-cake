// =============================================================
// USER AVATAR — Foto profil atau inisial nama
// Dipakai di header CustomerLayout dan halaman Profil.
// =============================================================

import { useState } from "react";

interface UserAvatarProps {
    name: string;
    url: string | null;
    /** Kelas Tailwind untuk ukuran, mis. "h-9 w-9 text-xs". */
    className?: string;
}

function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
    const initials = parts.map((part) => Array.from(part)[0]?.toUpperCase() ?? "").join("");
    return initials || "?";
}

function UserAvatarInner({ name, url, className = "h-10 w-10 text-sm" }: UserAvatarProps) {
    const [failed, setFailed] = useState(false);
    const showImage = Boolean(url) && !failed;

    return (
        <span
            className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-beige font-semibold text-mocha ${className}`}
        >
            {showImage ? (
                <img
                    src={url ?? undefined}
                    alt=""
                    onError={() => setFailed(true)}
                    className="h-full w-full object-cover"
                />
            ) : (
                <span aria-hidden="true">{getInitials(name)}</span>
            )}
        </span>
    );
}

export default function UserAvatar(props: UserAvatarProps) {
    // key: status "gagal dimuat" ter-reset otomatis saat URL foto berganti
    return <UserAvatarInner key={props.url ?? "none"} {...props} />;
}