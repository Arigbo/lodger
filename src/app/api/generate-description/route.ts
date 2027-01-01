import { NextResponse } from 'next/server';
import { ApiError, readJson, withApiHandler } from '@/lib/server/api';
import { generateListingDescription, type DescriptionInput } from '@/lib/listing-description';

/** Builds a listing description from structured property details (deterministic, no AI call). */
export const POST = withApiHandler(async (request: Request) => {
    const body = await readJson<DescriptionInput>(request);
    if (!body.type) throw new ApiError(400, 'Choose the property type first.');

    const amenities = Array.isArray(body.amenities) ? body.amenities.filter((a) => typeof a === 'string') : [];
    const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, 200) : undefined);
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v ? Number(v) || undefined : undefined);
    return NextResponse.json({
        description: generateListingDescription({
            title: text(body.title),
            type: text(body.type),
            bedrooms: num(body.bedrooms),
            bathrooms: num(body.bathrooms),
            amenities: amenities.slice(0, 30),
            address: text(body.address),
            city: text(body.city),
            state: text(body.state),
            country: text(body.country),
            school: text(body.school),
            price: num(body.price),
            currency: text(body.currency),
            rentPeriod: text(body.rentPeriod),
            monthlyInstalments: body.monthlyInstalments === true,
            cautionFee: num(body.cautionFee),
            leaseMonths: num(body.leaseMonths),
        }),
    });
});
