// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CookieNotice } from './cookie-notice';

const notice = () => screen.queryByRole('region', { name: 'Cookie notice' });

describe('CookieNotice', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('shows to a new visitor until they dismiss it', () => {
    render(<CookieNotice />);
    expect(notice()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(notice()).toBeNull();
    cleanup();
    render(<CookieNotice />);
    expect(notice()).toBeNull();
  });

  it('stays hidden in a frame, without counting as seen', () => {
    vi.stubGlobal('self', {});
    render(<CookieNotice />);
    expect(notice()).toBeNull();
    expect(window.localStorage.length).toBe(0);
  });
});
