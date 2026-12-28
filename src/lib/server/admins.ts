import 'server-only';
import { getAdminDb } from '@/firebase/admin';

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
