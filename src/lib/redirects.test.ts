import { describe, expect, it } from 'vitest';
import { pickRedirect, withRedirect } from './redirects';

describe('pickRedirect', () => {
  it('keeps a redirect inside the user area, query and all', () => {
    expect(pickRedirect('/student/properties?school=UNILAG&notify=1', '/student')).toBe('/student/properties?school=UNILAG&notify=1');
    expect(pickRedirect('/student?tab=x', '/student')).toBe('/student?tab=x');
    expect(pickRedirect('/student', '/student')).toBe('/student');
  });

  it('falls back to the dashboard otherwise', () => {
    expect(pickRedirect(null, '/student')).toBe('/student');
    expect(pickRedirect('/landlord/properties', '/student')).toBe('/student');
    expect(pickRedirect('/studentfoo', '/student')).toBe('/student');
    expect(pickRedirect('//evil.example/student', '/student')).toBe('/student');
    expect(pickRedirect('https://evil.example/student', '/student')).toBe('/student');
    expect(pickRedirect('/\\evil.example', '/student')).toBe('/student');
  });
});

describe('withRedirect', () => {
  it('appends the redirect, encoded', () => {
    expect(withRedirect('/auth/login', '/student/properties?q=a b')).toBe('/auth/login?redirect=%2Fstudent%2Fproperties%3Fq%3Da%20b');
    expect(withRedirect('/auth/signup?type=student', '/student')).toBe('/auth/signup?type=student&redirect=%2Fstudent');
    expect(withRedirect('/auth/login', null)).toBe('/auth/login');
  });
});
