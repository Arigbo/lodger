import { describe, expect, it } from 'vitest';
import { checkContactLeaks, checkDuplicateText, checkScamWording, findContactLeaks, findScamWording, hashText, normaliseForFingerprint, textFingerprint } from './text';
import { checkPrice, rentRangeFor } from './price';
import { checkLocation, distanceKm } from './location';
import { checkDuplicatePhotos, checkPhotoReviews, dHash, hammingDistance, hashBands, isDistinctiveHash } from './photos';
import { checkBurst, checkTrust, trustTier } from './trust';

describe('contact leaks', () => {
  it.each([
    ['Call 08031234567 for viewing', 'a phone number'],
    ['Reach me: +234 803 123 4567', 'a phone number'],
    ['0803-123-4567', 'a phone number'],
    ['0 8 0 3 1 2 3 4 5 6 7', 'a phone number'],
    ['Chat on wa.me/2348031234567', 'a WhatsApp link'],
    ['Message me on WhatsApp', 'a WhatsApp contact'],
    ['Join t.me/cheaprooms', 'a Telegram contact'],
    ['Email landlord@example.com', 'an email address'],
  ])('finds %s', (text, what) => {
    expect(findContactLeaks(text)).toContain(what);
  });

  it('passes ordinary descriptions, including prices and sizes', () => {
    const text = 'Self contain, 2 minutes from the school gate. Rent ₦450,000 a year. Room is 12 sqm with borehole and prepaid meter.';
    expect(findContactLeaks(text)).toEqual([]);
    expect(checkContactLeaks(text).outcome).toBe('pass');
  });

  it('sends leaks to review with a readable reason', () => {
    const result = checkContactLeaks('WhatsApp 08031234567');
    expect(result.outcome).toBe('review');
    expect(result.reason).toMatch(/phone number and a WhatsApp contact/);
  });
});

describe('scam wording', () => {
  it.each([
    ['You must pay before viewing the room', 'payment before viewing'],
    ['Inspection fee of 5k applies', 'a viewing or inspection fee'],
    ['Pay a deposit to secure the room today', 'a deposit to secure the room'],
    ['Send the deposit to my account', 'a request to send money directly'],
    ['Agent fee 10%', 'an agent fee'],
    ['Agreement and commission apply', 'an agent fee'],
    ['Payment by gift card only', 'an unusual payment method'],
  ])('flags %s', (text, what) => {
    expect(findScamWording(text)).toContain(what);
  });

  it('passes a normal listing', () => {
    expect(checkScamWording('Quiet room, tiled floors, pay through Lodger after signing the lease.').outcome).toBe('pass');
  });

  it('asks for review, never rejects', () => {
    expect(checkScamWording('Pay before viewing').outcome).toBe('review');
  });
});

describe('text fingerprint', () => {
  const long = 'A bright self contain close to the main gate with a borehole, a prepaid meter, tiled floors and a fenced compound for students.';
  it('ignores case, punctuation, numbers and spacing', () => {
    expect(normaliseForFingerprint('Hello,   WORLD! 123')).toBe('hello world');
    expect(textFingerprint(long)).toBe(textFingerprint(long.toUpperCase().replace(/ /g, '  ') + '!!'));
  });
  it('skips short text', () => {
    expect(textFingerprint('Nice room')).toBeNull();
  });
  it('hashes differently for different text', () => {
    expect(hashText('a')).not.toBe(hashText('b'));
  });
  it('flags only other landlords', () => {
    const fp = textFingerprint(long);
    expect(checkDuplicateText(fp, [{ propertyId: 'p2', landlordId: 'me' }], 'me', 'p1').outcome).toBe('pass');
    expect(checkDuplicateText(fp, [{ propertyId: 'p2', landlordId: 'other' }], 'me', 'p1').outcome).toBe('review');
    expect(checkDuplicateText(null, [{ propertyId: 'p2', landlordId: 'other' }], 'me', 'p1').outcome).toBe('pass');
  });
});

describe('price sanity', () => {
  it('uses the most specific range', () => {
    expect(rentRangeFor({ price: 1, rentPeriod: 'year', location: { school: 'University of Lagos', city: 'Lagos' } }).place).toBe('University of Lagos');
    expect(rentRangeFor({ price: 1, rentPeriod: 'year', location: { city: 'Lagos' } }).place).toBe('Lagos');
    expect(rentRangeFor({ price: 1, rentPeriod: 'year', location: { city: 'Nowhere', state: 'Rivers' } }).place).toBe('Rivers');
    expect(rentRangeFor({ price: 1, rentPeriod: 'year', location: { city: 'Nowhere' } }).place).toBe('Nigeria');
  });
  it('passes usual rent and reviews outliers by period', () => {
    expect(checkPrice({ price: 450_000, currency: 'NGN', rentPeriod: 'year', location: { city: 'Lagos' } }).outcome).toBe('pass');
    expect(checkPrice({ price: 5_000, currency: 'NGN', rentPeriod: 'year', location: { city: 'Lagos' } }).outcome).toBe('review');
    expect(checkPrice({ price: 50_000_000, currency: 'NGN', rentPeriod: 'year' }).outcome).toBe('review');
    // ₦450,000 a month is high but within the monthly range; a yearly figure typed as monthly is caught at ₦4.5m.
    expect(checkPrice({ price: 450_000, currency: 'NGN', rentPeriod: 'month' }).outcome).toBe('pass');
    expect(checkPrice({ price: 4_500_000, currency: 'NGN', rentPeriod: 'month' }).outcome).toBe('review');
  });
  it('explains the range in naira', () => {
    expect(checkPrice({ price: 5_000, currency: 'NGN', rentPeriod: 'year', location: { city: 'Lagos' } }).reason).toMatch(/₦5,000 a year is lower than we usually see near Lagos \(₦120,000 to ₦10,000,000 a year\)/);
  });
  it("doesn't judge other currencies", () => {
    expect(checkPrice({ price: 5, currency: 'USD', rentPeriod: 'month' }).outcome).toBe('not_run');
  });
});

describe('location sanity', () => {
  const unilag = { lat: 6.5158, lng: 3.3966 };
  it('measures distance', () => {
    expect(distanceKm(unilag, { lat: 9.0765, lng: 7.3986 })).toBeGreaterThan(500); // Abuja
    expect(distanceKm(unilag, unilag)).toBe(0);
  });
  it('passes a pin near the campus', () => {
    expect(checkLocation({ lat: 6.52, lng: 3.39, school: 'University of Lagos' }).outcome).toBe('pass');
  });
  it('reviews a home "near UNILAG" pinned in Abuja', () => {
    const result = checkLocation({ lat: 9.0765, lng: 7.3986, school: 'University of Lagos' });
    expect(result.outcome).toBe('review');
    expect(result.reason).toMatch(/km from University of Lagos/);
  });
  it('reviews a missing pin', () => {
    expect(checkLocation({ lat: null, lng: null, school: 'University of Lagos' }).outcome).toBe('review');
  });
  it('checks unknown campuses are at least in Nigeria', () => {
    expect(checkLocation({ lat: 51.5, lng: -0.12, school: 'Some Polytechnic', country: 'Nigeria' }).outcome).toBe('review');
    expect(checkLocation({ lat: 7.1, lng: 4.8, school: 'Some Polytechnic', country: 'Nigeria' }).outcome).toBe('not_run');
  });
});

describe('photo hashes', () => {
  const gradient = Array.from({ length: 72 }, (_, i) => (i % 9) * 20 + Math.floor(i / 9));
  const reversed = gradient.map((v) => 255 - v);
  it('computes a 64-bit hex dHash', () => {
    expect(dHash(gradient)).toMatch(/^[0-9a-f]{16}$/);
    expect(dHash(gradient)).toBe('0000000000000000');
    expect(dHash(reversed)).toBe('ffffffffffffffff');
    expect(() => dHash([1, 2, 3])).toThrow();
  });
  it('measures hamming distance', () => {
    expect(hammingDistance('0000000000000000', 'ffffffffffffffff')).toBe(64);
    expect(hammingDistance('0000000000000000', '0000000000000003')).toBe(2);
  });
  it('indexes four bands; near hashes share one', () => {
    expect(hashBands('0123456789abcdef')).toEqual(['0_0123', '1_4567', '2_89ab', '3_cdef']);
    const a = hashBands('0123456789abcdef');
    const b = hashBands('0123456789abcde0');
    expect(a.some((band) => b.includes(band))).toBe(true);
  });
  it('skips flat images', () => {
    expect(isDistinctiveHash('0000000000000000')).toBe(false);
    expect(isDistinctiveHash('0f0f0f0f0f0f0f0f')).toBe(true);
  });
  it("flags photos on another landlord's listing, not the landlord's own", () => {
    const photos = [{ url: 'a', hash: '0f0f0f0f0f0f0f0f' }, { url: 'b', hash: 'f0f0f0f0f0f0f0f0' }];
    expect(checkDuplicatePhotos(photos, [{ hash: '0f0f0f0f0f0f0f0e', propertyId: 'x', landlordId: 'me' }], 'me', 'p').outcome).toBe('pass');
    const flagged = checkDuplicatePhotos(photos, [{ hash: '0f0f0f0f0f0f0f0e', propertyId: 'x', landlordId: 'other' }], 'me', 'p');
    expect(flagged.outcome).toBe('review');
    expect(flagged.reason).toMatch(/^Photo 1 is already/);
    expect(checkDuplicatePhotos(photos, [{ hash: '00ff00ff00ff00ff', propertyId: 'x', landlordId: 'other' }], 'me', 'p').outcome).toBe('pass');
    expect(checkDuplicatePhotos([{ url: 'a', hash: null }], [], 'me', 'p').outcome).toBe('not_run');
  });
});

describe('photo reviews', () => {
  it('records not_run visibly when the review could not run', () => {
    const result = checkPhotoReviews(null, 'No Gemini key is configured.');
    expect(result.outcome).toBe('not_run');
    expect(result.reason).toMatch(/No Gemini key is configured\. Photos were not checked automatically\./);
  });
  it('fails unsafe photos and reviews irrelevant ones', () => {
    expect(checkPhotoReviews([{ safety: 'SAFE', context: 'RELEVANT' }, { safety: 'UNSAFE', context: 'RELEVANT' }]).outcome).toBe('fail');
    const irrelevant = checkPhotoReviews([{ safety: 'SAFE', context: 'IRRELEVANT' }, { safety: 'SAFE', context: 'RELEVANT' }]);
    expect(irrelevant.outcome).toBe('review');
    expect(irrelevant.reason).toMatch(/^Photo 1 doesn't look like a photo of the home/);
    expect(checkPhotoReviews([{ safety: 'SAFE', context: 'RELEVANT' }]).outcome).toBe('pass');
  });
});

describe('trust and burst', () => {
  const now = new Date('2027-01-01T00:00:00Z');
  it('derives the tier', () => {
    expect(trustTier({ accountCreatedAt: '2026-12-30T00:00:00Z', now })).toBe('new');
    expect(trustTier({ accountCreatedAt: '2026-11-01T00:00:00Z', now })).toBe('established');
    expect(trustTier({ accountCreatedAt: '2026-12-30T00:00:00Z', now, verifiedLandlord: true })).toBe('verified');
    expect(trustTier({ accountCreatedAt: '2026-01-01T00:00:00Z', now, verifiedLandlord: true, upheldReports: 2 })).toBe('restricted');
    expect(trustTier({ accountCreatedAt: null, now })).toBe('new');
  });
  it('reviews restricted accounts and bursts', () => {
    expect(checkTrust('restricted').outcome).toBe('review');
    expect(checkTrust('new').outcome).toBe('pass');
    expect(checkBurst(1).outcome).toBe('pass');
    expect(checkBurst(3).outcome).toBe('review');
    expect(checkBurst(null).outcome).toBe('not_run');
  });
});
