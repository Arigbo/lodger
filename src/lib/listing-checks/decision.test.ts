import { describe, expect, it } from 'vitest';
import type { CheckResult } from '@/lib/listing-moderation';
import { isListingLive, moderationMessage, moderationStatusOf } from '@/lib/listing-moderation';
import { decideModeration } from './decision';

const check = (outcome: CheckResult['outcome'], reason = ''): CheckResult => ({ id: 'price', label: 'x', outcome, reason });

describe('decideModeration', () => {
  it('goes live when every check passes, even for a first listing', () => {
    expect(decideModeration([check('pass'), check('pass')])).toEqual({ status: 'live', reasons: [] });
  });
  it('does not hold a listing for checks that did not run', () => {
    expect(decideModeration([check('pass'), check('not_run', 'No Gemini key')]).status).toBe('live');
  });
  it('sends flagged listings to review with the reasons', () => {
    expect(decideModeration([check('pass'), check('review', 'Price is odd.')])).toEqual({ status: 'in_review', reasons: ['Price is odd.'] });
  });
  it('rejects on any failure, ahead of reviews', () => {
    expect(decideModeration([check('review', 'a'), check('fail', 'Unsafe photo.')])).toEqual({ status: 'rejected', reasons: ['Unsafe photo.'] });
  });
  it("doesn't let an edit skip a reviewer's hold or rejection", () => {
    expect(decideModeration([check('pass')], { status: 'rejected', decidedBy: 'admin' }).status).toBe('in_review');
    expect(decideModeration([check('pass')], { status: 'in_review', decidedBy: 'admin' }).status).toBe('in_review');
    expect(decideModeration([check('pass')], { status: 'in_review', decidedBy: 'checks' }).status).toBe('live');
    expect(decideModeration([check('pass')], { status: 'live', decidedBy: 'admin' }).status).toBe('live');
  });
});

describe('listing moderation helpers', () => {
  it('treats listings without a status as live', () => {
    expect(isListingLive({})).toBe(true);
    expect(isListingLive({ moderationStatus: null })).toBe(true);
    expect(isListingLive({ moderationStatus: 'in_review' })).toBe(false);
    expect(moderationStatusOf({ moderationStatus: 'rejected' })).toBe('rejected');
  });
  it('tells the landlord what is happening', () => {
    expect(moderationMessage({})).toBeNull();
    expect(moderationMessage({ moderationStatus: 'in_review' })?.title).toBe('In review, usually within 24 hours');
    expect(moderationMessage({ moderationStatus: 'rejected', verification: { reasons: ['Photo 2 is unsafe.'] } })?.title).toBe('Rejected: Photo 2 is unsafe.');
    expect(moderationMessage({ moderationStatus: 'rejected', verification: { reasons: ['Photo 2 is unsafe.'] } })?.description).toMatch(/Fix it and save the listing again/);
  });
});
