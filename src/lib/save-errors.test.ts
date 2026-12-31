import { describe, expect, it } from 'vitest';
import { describeSaveError } from './save-errors';

const withCode = (code: string, message = '') => Object.assign(new Error(message), { code });
const withStatus = (status: number, message = `Request failed (${status})`) => Object.assign(new Error(message), { status, name: 'ApiRequestError' });

describe('describeSaveError', () => {
  it('explains a 403 instead of blaming the connection', () => {
    const { title, description } = describeSaveError(withStatus(403), 'save your draft');
    expect(title).toBe("Couldn't save your draft");
    expect(description).toContain('403');
    expect(description).not.toMatch(/connection/i);
  });

  it('reads the status from a "Request failed (403)" message too', () => {
    expect(describeSaveError(new Error('Request failed (403)'), 'publish').description).toContain('403');
  });

  it('explains permission errors from Firestore', () => {
    expect(describeSaveError(withCode('permission-denied'), 'save your draft').description).toMatch(/permission denied/i);
  });

  it('only blames the connection when it is the connection', () => {
    expect(describeSaveError(withCode('unavailable'), 'save').description).toMatch(/connection/i);
    expect(describeSaveError(new TypeError('Failed to fetch'), 'save').description).toMatch(/connection/i);
  });

  it('uses the upload messages for photo upload failures', () => {
    expect(describeSaveError(withCode('media/not-configured'), 'publish').title).toBe('Photo uploads are not set up yet');
  });

  it('falls back to the error message', () => {
    expect(describeSaveError(new Error('Document too large'), 'save').description).toBe('Document too large. Please try again.');
  });
});
