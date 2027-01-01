import 'server-only';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { getAdminDb } from '@/firebase/admin';
import { ApiError, requireUser } from '@/lib/server/api';

/**
 * Admin accounts by email, from ADMIN_EMAILS (comma-separated). An email only
 * counts once its owner has verified it. Otherwise admins are the users with an
 * admin_users/{uid} record or the 'admin' role.
 */
const adminEmails = new Set(
  (process.env.ADMIN_EMAILS || 'arigbo.lodger@gmail.com')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
);

export async function isAdmin(uid: string, email?: string, emailVerified?: boolean) {
  if (email && emailVerified && adminEmails.has(email.toLowerCase())) return true;
  const db = getAdminDb();
  const [user, adminRecord] = await Promise.all([
    db.collection('users').doc(uid).get(),
    db.collection('admin_users').doc(uid).get(),
  ]);
  return user.data()?.role === 'admin' || adminRecord.exists;
}

/** Verifies the caller is signed in and an admin. */
export async function requireAdmin(request: Request): Promise<DecodedIdToken> {
  const token = await requireUser(request);
  if (!(await isAdmin(token.uid, token.email, token.email_verified))) {
    throw new ApiError(403, 'Admins only.');
  }
  return token;
}
