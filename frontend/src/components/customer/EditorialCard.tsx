import { Link } from "react-router-dom";

interface Props {
    to: string;
    name: string;
    category: string;
    price: string;
    availability: string;
    imageUrl: string | null;
}

export default function EditorialCard({ to, name, category, price, availability, imageUrl }: Props) {
    return (
        <Link to={to} className="group flex min-w-0 gap-3 rounded-2xl border border-beige bg-white p-2 sm:flex-col sm:text-center">
            <div className="h-[104px] w-[104px] shrink-0 overflow-hidden rounded-xl bg-beige sm:h-[200px] sm:w-full">
                {imageUrl && (
                    <img src={imageUrl} alt="" loading="lazy" className="h-full w-full object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105" />
                )}
            </div>
            <div className="min-w-0 self-center sm:self-stretch sm:pb-2">
                <p className="text-xs font-semibold text-mocha">{category}</p>
                <h3 className="line-clamp-2 font-serif text-xl font-semibold leading-tight">{name}</h3>
                <p className="mt-1 text-sm font-bold">Mulai {price}</p>
                <p className="text-xs text-warm-gray-dark">{availability}</p>
            </div>
        </Link>
    );
}