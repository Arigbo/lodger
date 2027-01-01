import { formatPrice } from '@/lib/utils';
import { leaseLengthText, monthlyInstalmentsText } from '@/lib/rent';

/**
 * "Draft for me" on the add-property wizard: a plain, honest starting
 * description written from what the landlord entered. No estate-agent hype,
 * nothing the landlord didn't tell us, and written for students.
 */
export type DescriptionInput = {
  title?: string;
  type?: string;
  bedrooms?: number;
  bathrooms?: number;
  amenities?: string[];
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  school?: string;
  price?: number;
  currency?: string;
  rentPeriod?: 'month' | 'year' | string;
  monthlyInstalments?: boolean;
  cautionFee?: number | string | null;
  leaseMonths?: number;
};

const STREET_WORDS = /\b(road|rd|street|str|st|avenue|ave|close|crescent|cres|way|lane|ln|drive|dr|expressway|express|junction|jct|bypass|highway|hwy|off)\b\.?/i;
const COUNTRY_WORDS = new Set(['nigeria', 'ng']);

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+state$/, '');

function isAreaName(part: string, exclude: Set<string>): boolean {
  const p = part.trim();
  if (!p || p.length > 30 || /\d/.test(p) || STREET_WORDS.test(p)) return false;
  if (p.split(/\s+/).length > 3) return false;
  const n = norm(p);
  return !exclude.has(n) && !COUNTRY_WORDS.has(n);
}

/**
 * The neighbourhood a home is in ("Akoka", "Choba"), taken from the address
 * or the title, falling back to the city. The city is often the wider area
 * ("Yaba", "Port Harcourt"), so a more specific name from the address wins.
 */
export function areaFromListing({ address, title, city, state, country }: Pick<DescriptionInput, 'address' | 'title' | 'city' | 'state' | 'country'>): string {
  const exclude = new Set([city, state, country].filter((v): v is string => !!v?.trim()).map(norm));
  const fromAddress = (address ?? '').split(',').reverse().find((part) => isAreaName(part, exclude));
  if (fromAddress) return fromAddress.trim();

  const cleanTitle = (title ?? '').replace(/\([^()]*\)/g, ' ').trim();
  const parts = cleanTitle.split(',');
  if (parts.length > 1) {
    const last = parts[parts.length - 1];
    if (isAreaName(last, exclude)) return last.trim();
  }
  return city?.trim() || state?.trim() || '';
}

/** "a, b and c" */
export function listJoin(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function homePhrase(type: string | undefined, bedrooms: number): string {
  switch (type) {
    case 'Self Contain':
      return 'A self-contain';
    case 'Hostel':
      return 'A room in a hostel';
    case 'Studio':
      return 'A studio flat';
    case undefined:
    case '':
      return bedrooms > 0 ? `A ${bedrooms}-bedroom home` : 'A home';
    default:
      return bedrooms > 0 ? `A ${bedrooms}-bedroom ${type.toLowerCase()}` : `A ${type.toLowerCase()}`;
  }
}

export function generateListingDescription(data: DescriptionInput): string {
  const bedrooms = Number(data.bedrooms) || 0;
  const bathrooms = Number(data.bathrooms) || 0;
  const area = areaFromListing(data);
  const school = data.school?.trim();
  const sentences: string[] = [];

  // Where it is.
  let opening = homePhrase(data.type, bedrooms);
  if (area) opening += ` in ${area}`;
  if (school) opening += `${area ? ',' : ''} near ${school}`;
  sentences.push(`${opening}.`);

  // Rooms, for homes with more than one room.
  const singleRoom = data.type === 'Self Contain' || data.type === 'Hostel' || data.type === 'Studio';
  if (!singleRoom && (bedrooms > 1 || bathrooms > 1)) {
    sentences.push(`It has ${plural(bedrooms, 'bedroom')} and ${plural(bathrooms, 'bathroom')}.`);
  }

  // Money, in plain numbers.
  const price = Number(data.price) || 0;
  if (price > 0) {
    const currency = data.currency || 'NGN';
    const period = data.rentPeriod === 'month' ? 'month' : data.rentPeriod === 'year' ? 'year' : null;
    let rent = `Rent is ${formatPrice(price, currency)}${period ? ` a ${period}` : ''}`;
    const instalments = period === 'year' ? monthlyInstalmentsText({ price, currency, rentPeriod: 'year', monthlyInstalments: data.monthlyInstalments === true }) : null;
    if (instalments) rent += ` (${instalments})`;
    const caution = Number(data.cautionFee) || 0;
    if (caution > 0) rent += `, plus a refundable caution fee of ${formatPrice(caution, currency)}`;
    sentences.push(`${rent}.`);
    if (data.leaseMonths) sentences.push(`The lease is for ${leaseLengthText({ leaseMonths: data.leaseMonths })}.`);
  }

  // Every amenity the landlord ticked (never "and 2 more").
  const amenities = (data.amenities ?? []).map((a) => a.trim()).filter(Boolean);
  if (amenities.length) sentences.push(`What you get: ${listJoin(amenities)}.`);

  sentences.push('Send a request on Lodger to ask a question or arrange a viewing.');
  return sentences.join(' ');
}
