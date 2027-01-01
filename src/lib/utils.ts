
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
}

/** Formats money for Nigerian readers: "₦45,000". Lodger prices are in naira unless a listing says otherwise. */
export function formatPrice(price: number, currency: string = "NGN") {
    return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency: currency,
        // "₦450,000" rather than "NGN 450,000"; USD stays "$".
        currencyDisplay: "narrowSymbol",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    }).format(price);
}

export function haversineDistance(
    coords1: { lat: number; lng: number },
    coords2: { lat: number; lng: number }
): number {
    const toRad = (x: number) => (x * Math.PI) / 180;

    const R = 6371; // Earth radius in kilometers
    const dLat = toRad(coords2.lat - coords1.lat);
    const dLon = toRad(coords2.lng - coords1.lng);
    const lat1 = toRad(coords1.lat);
    const lat2 = toRad(coords2.lat);

    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const d = R * c;

    return d;
}


