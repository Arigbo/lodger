import { describe, expect, it } from 'vitest';
import { contactUnlockedBy, MAX_CONTACT_IDS, parseContactIds } from '@/lib/contacts';

describe('contactUnlockedBy', () => {
  const app = { tenantId: 'student', landlordId: 'landlord' };

  it('lets a landlord see any applicant', () => {
    for (const status of ['pending', 'approved', 'declined']) {
      expect(contactUnlockedBy('landlord', { ...app, status })).toBe('student');
    }
  });

  it('lets a student see the landlord only once approved', () => {
    expect(contactUnlockedBy('student', { ...app, status: 'pending' })).toBeNull();
    expect(contactUnlockedBy('student', { ...app, status: 'declined' })).toBeNull();
    expect(contactUnlockedBy('student', { ...app, status: 'approved' })).toBe('landlord');
    expect(contactUnlockedBy('student', { ...app, status: 'accepted' })).toBe('landlord');
  });

  it('unlocks nothing for anyone else', () => {
    expect(contactUnlockedBy('someone', { ...app, status: 'approved' })).toBeNull();
    expect(contactUnlockedBy('landlord', { tenantId: '', landlordId: 'landlord', status: 'approved' })).toBeNull();
  });
});

describe('parseContactIds', () => {
  it('dedupes and drops the caller', () => {
    expect(parseContactIds(['a', 'b', 'a', 'me'], 'me')).toEqual(['a', 'b']);
  });

  it('rejects anything that is not a short list of ids', () => {
    expect(parseContactIds('a', 'me')).toBeNull();
    expect(parseContactIds([1], 'me')).toBeNull();
    expect(parseContactIds([''], 'me')).toBeNull();
    expect(parseContactIds(['users/x'], 'me')).toBeNull();
    expect(parseContactIds(Array.from({ length: MAX_CONTACT_IDS + 1 }, (_, i) => `u${i}`), 'me')).toBeNull();
  });
});
