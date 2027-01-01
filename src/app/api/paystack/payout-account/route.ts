import { NextResponse } from 'next/server';
import { ApiError, readJson, requireProfile, requireUser, withApiHandler } from '@/lib/server/api';
import { createSubaccount, listBanks, resolveAccount, updateSubaccount } from '@/lib/server/paystack';
import { siteConfig } from '@/config/site';

export const dynamic = 'force-dynamic';

type Body = { bankCode?: string; accountNumber?: string };

/**
 * Sets the bank account a landlord's naira rent is paid into. The account name comes
 * from the bank (Paystack resolves it), and a Paystack subaccount is created or
 * updated so each payment splits automatically: the landlord's share to them,
 * Lodger's fee (if any, see siteConfig.platformCommissionRate) to Lodger. The
 * checkout always sends the fee explicitly, so the stored percentage is only
 * a default.
 */
export const POST = withApiHandler(async (request: Request) => {
  const { uid } = await requireUser(request);
  const { ref, privateRef, profile } = await requireProfile(uid, 'landlord');
  const { bankCode = '', accountNumber = '' } = await readJson<Body>(request);

  if (!/^\d{10}$/.test(accountNumber)) throw new ApiError(400, 'Enter your 10-digit account number.');
  const bank = (await listBanks()).find((b) => b.code === bankCode);
  if (!bank) throw new ApiError(400, 'Choose your bank from the list.');

  const resolved = await resolveAccount(accountNumber, bank.code);
  const input = {
    business_name: (profile.legalName || profile.name || resolved.account_name).slice(0, 100),
    bank_code: bank.code,
    account_number: accountNumber,
    percentage_charge: Math.round(siteConfig.platformCommissionRate * 100),
  };

  const existing = profile.paystackSubaccountCode;
  const { subaccount_code } = existing ? await updateSubaccount(existing, input) : await createSubaccount(input);

  const payoutAccount = {
    bankName: bank.name,
    accountName: resolved.account_name,
    last4: accountNumber.slice(-4),
    updatedAt: new Date().toISOString(),
  };
  // The account details stay private; the public profile only says online payment is possible.
  await privateRef.set({ paystackSubaccountCode: subaccount_code || existing, payoutAccount }, { merge: true });
  await ref.set({ acceptsPaystack: true }, { merge: true });

  return NextResponse.json({ payoutAccount });
});
