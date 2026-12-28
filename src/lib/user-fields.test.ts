import { describe, expect, it } from 'vitest';
import { mergeOwnProfile, PRIVATE_PROFILE_FIELDS, SERVER_ONLY_PRIVATE_FIELDS, splitProfileFields } from '@/lib/user-fields';

describe('splitProfileFields', () => {
  it('sends contact, identity and payment fields to the private document', () => {
    const { publicData, privateData } = splitProfileFields({
      name: 'Ada',
      bio: 'Hi',
      school: 'UNILAG',
      email: 'ada@example.com',
      phone: '+234800',
      legalName: 'Ada Lovelace',
      bookmarkedPropertyIds: ['p1'],
    });
    expect(publicData).toEqual({ name: 'Ada', bio: 'Hi', school: 'UNILAG' });
    expect(privateData).toEqual({
      email: 'ada@example.com',
      phone: '+234800',
      legalName: 'Ada Lovelace',
      bookmarkedPropertyIds: ['p1'],
    });
  });

  it('keeps every server-only private field private', () => {
    for (const field of SERVER_ONLY_PRIVATE_FIELDS) {
      expect(PRIVATE_PROFILE_FIELDS).toContain(field);
    }
  });
});

describe('mergeOwnProfile', () => {
  it('prefers private values and falls back to legacy public ones', () => {
    const merged = mergeOwnProfile(
      { id: 'u1', name: 'Ada', phone: 'old-public' } as { id: string; name: string; phone?: string },
      { phone: '+234800', email: 'ada@example.com', legalName: undefined },
    );
    expect(merged).toEqual({ id: 'u1', name: 'Ada', phone: '+234800', email: 'ada@example.com' });
  });

  it('handles a missing private document', () => {
    expect(mergeOwnProfile({ id: 'u1' }, null)).toEqual({ id: 'u1' });
  });
});
