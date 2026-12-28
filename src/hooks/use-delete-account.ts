'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getAuth, signOut } from 'firebase/auth';
import { apiPost } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';

/** Deletes the signed-in user's account through /api/account/delete, then signs out. */
export function useDeleteAccount() {
  const router = useRouter();
  const { toast } = useToast();
  const [isDeleting, setIsDeleting] = useState(false);

  async function deleteAccount() {
    setIsDeleting(true);
    try {
      await apiPost('/api/account/delete');
      await signOut(getAuth()).catch(() => undefined);
      toast({ title: 'Account deleted', description: 'Your account and personal details have been removed.' });
      router.push('/');
    } catch (error) {
      toast({
        variant: 'destructive',
        title: "Couldn't delete your account",
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setIsDeleting(false);
    }
  }

  return { deleteAccount, isDeleting };
}
