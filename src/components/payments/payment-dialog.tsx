'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Building, CreditCard, Lock, CheckCircle, Landmark } from 'lucide-react';
import { cn, formatPrice } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useFirestore } from '@/firebase';
import { collection, addDoc } from 'firebase/firestore';
import { loadStripe } from '@stripe/stripe-js';
import { Elements } from '@stripe/react-stripe-js';
import StripeCheckoutForm from '@/components/payments/stripe-checkout-form';
import { apiPost, authHeaders } from "@/lib/api-client";
import { paymentOptions, rentForMonths, type RentPeriod } from "@/lib/rent";
import { getErrorMessage } from "@/lib/errors";

// Loaded lazily, and only when card payments are configured.
const STRIPE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
let stripePromise: ReturnType<typeof loadStripe> | null = null;
const getStripe = () => (STRIPE_KEY ? (stripePromise ??= loadStripe(STRIPE_KEY)) : null);

interface PaymentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onPaymentSuccess: (details: { months: number, method: 'Offline' | 'Stripe', amount: number, transactionId?: string }) => void;
  /** The listing's price for one rent period. */
  amount: number;
  /** What `amount` covers (default: a month). */
  rentPeriod?: RentPeriod;
  /** The lease being paid for; needed for Paystack checkout. */
  leaseId?: string;
  /** The landlord has a Paystack payout account, so naira can be paid online. */
  paystackEnabled?: boolean;
  tenantName: string;
  tenantId: string;
  landlordId: string;
  propertyId: string;
  currency?: string;
  destinationAccountId?: string;
  metadata?: Record<string, string | number | undefined>;
}

export default function PaymentDialog({
  isOpen,
  onClose,
  onPaymentSuccess,
  amount,
  rentPeriod = 'month',
  leaseId,
  paystackEnabled = false,
  tenantName,
  tenantId,
  landlordId,
  propertyId,
  currency = 'USD',
  destinationAccountId,
  metadata = {},
}: PaymentDialogProps) {
  const [step, setStep] = useState(1);
  const [isProcessing, setIsProcessing] = useState(false);
  const options = paymentOptions(rentPeriod);
  const [months, setMonths] = useState(options[0].months);
  const [paymentMethod, setPaymentMethod] = useState<'Offline' | 'Stripe' | 'Paystack'>('Offline');
  const [createdTransactionId, setCreatedTransactionId] = useState<string | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const { toast } = useToast();
  const firestore = useFirestore();

  const totalAmount = rentForMonths(amount, rentPeriod, months);
  const canPayWithPaystack = paystackEnabled && Boolean(leaseId) && currency.toUpperCase() === 'NGN';
  const canPayWithStripe = Boolean(destinationAccountId) && currency.toUpperCase() !== 'NGN';
  const selectedLabel = options.find((o) => o.months === months)?.label ?? `${months} months`;

  const startPaystackCheckout = async () => {
    setPaymentMethod('Paystack');
    setIsProcessing(true);
    try {
      const { authorizationUrl } = await apiPost<{ authorizationUrl: string }>('/api/paystack/initialize', { leaseId, months });
      window.location.assign(authorizationUrl);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Payment error',
        description: getErrorMessage(error) || 'Could not start the payment. Please try again.',
      });
      setIsProcessing(false);
    }
  };

  const handleOfflinePayment = async () => {
    setIsProcessing(true);
    try {
      const transactionsRef = collection(firestore, 'transactions');
      const docRef = await addDoc(transactionsRef, {
        ...metadata,
        landlordId,
        tenantId,
        propertyId,
        amount: totalAmount,
        currency,
        months,
        date: new Date().toISOString(),
        type: metadata.type || 'Rent',
        paymentMethod: 'Offline',
        status: 'Pending Verification',
      });

      setCreatedTransactionId(docRef.id);

      setIsProcessing(false);
      setStep(4); // Success step
    } catch (error) {
      console.error("Error creating transaction:", error);
      toast({
        variant: 'destructive',
        title: "Transaction Error",
        description: "Failed to record your offline payment request."
      });
      setIsProcessing(false);
    }
  };

  const initStripePayment = async () => {
    if (!STRIPE_KEY) {
      toast({
        variant: 'destructive',
        title: "Card payments unavailable",
        description: "Online card payments aren't set up yet. Please choose bank transfer instead.",
      });
      return;
    }
    setIsProcessing(true);
    try {
      const response = await fetch('/api/create-payment-intent', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({
          amount: totalAmount,
          currency,
          landlordId,
          metadata: {
            tenantId,
            propertyId,
            tenantName,
            months: months.toString(),
            type: metadata.type || 'Rent',
            ...metadata
          }
        }),
      });

      const data = await response.json();
      if (data.clientSecret) {
        setClientSecret(data.clientSecret);
        setStep(3);
      } else {
        throw new Error(data.message || data.error || 'Failed to initialize payment');
      }
    } catch (error) {
      console.error("Stripe Init Error:", error);
      toast({
        variant: 'destructive',
        title: "Payment Error",
        description: getErrorMessage(error) || "Failed to initialize card payment."
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStripeSuccess = async (paymentIntentId: string) => {
    // The Stripe webhook records the completed transaction on the server
    // (tenants cannot write completed payments themselves).
    console.info('Stripe payment succeeded:', paymentIntentId);
    setStep(4);
  };

  const handleFinish = () => {
    onPaymentSuccess({ months, method: paymentMethod === 'Stripe' ? 'Stripe' : 'Offline', amount: totalAmount, transactionId: createdTransactionId || undefined });
    toast({
      title: "Payment Recorded",
      description: `Your payment of ${formatPrice(totalAmount, currency)} has been submitted.`,
    });
    setStep(1);
    setMonths(options[0].months);
    setPaymentMethod('Offline');
    setClientSecret(null);
    onClose();
  };

  const handleClose = () => {
    if (isProcessing) return;
    setStep(1);
    onClose();
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-xl w-[95vw] p-0 border-none bg-white/80 backdrop-blur-2xl shadow-sm rounded-3xl overflow-visible">
        <div className="flex flex-col">
          {/* Progress Header */}
          <div className="relative h-24 bg-primary p-6 flex items-center justify-between rounded-t-[2.5rem]">
            <div className="absolute inset-0 bg-gradient-to-br from-black/20 to-transparent" />
            <div className="relative z-10">
              <DialogTitle className="text-xl font-bold tracking-tight text-white flex items-center gap-3">
                <CreditCard className="h-6 w-6" /> Payment Process
              </DialogTitle>
              <div className="flex items-center gap-2 mt-1">
                <div className={cn("h-1 w-8 rounded-full transition-colors", step >= 1 ? "bg-card" : "bg-white/20")} />
                <div className={cn("h-1 w-8 rounded-full transition-colors", step >= 2 ? "bg-card" : "bg-white/20")} />
                <div className={cn("h-1 w-8 rounded-full transition-colors", step >= 3 ? "bg-card" : "bg-white/20")} />
              </div>
            </div>
            <div className="relative z-10 flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-md">
              <Lock className="h-5 w-5 text-white" />
            </div>
          </div>

          <div className="p-6 md:p-8 space-y-6">
            {/* Step 1: Duration */}
            {step === 1 && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="space-y-2">
                  <h3 className="text-2xl font-bold tracking-tight">Select Duration</h3>
                  <p className="text-sm font-medium text-muted-foreground">
                    {rentPeriod === 'year' ? 'Pay the full year, or half now and half later.' : 'How many months of rent are you paying today?'}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <Label htmlFor="months" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-1">{rentPeriod === 'year' ? 'Period' : 'Months'}</Label>
                    <Select value={months.toString()} onValueChange={(val) => setMonths(parseInt(val))}>
                      <SelectTrigger id="months" className="h-11 rounded-2xl border-muted/20 bg-muted/5 font-bold text-xl px-6 focus:ring-primary/20">
                        <SelectValue placeholder="Months" />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl border-none shadow-sm">
                        {options.map((o) => (
                          <SelectItem key={o.months} value={o.months.toString()} className="h-12 rounded-xl font-bold">
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="p-6 rounded-3xl bg-primary/5 flex flex-col justify-center gap-1 border border-primary/10">
                    <p className="text-xs font-semibold uppercase tracking-wider text-primary/60">Total Amount</p>
                    <p className="text-3xl font-bold tracking-tight text-primary">
                      {formatPrice(totalAmount, currency)}
                    </p>
                    <p className="text-xs font-bold text-muted-foreground/60 uppercase">
                      {rentPeriod === 'year' ? `${selectedLabel} of ${formatPrice(amount, currency)}/yr` : `${months} x ${formatPrice(amount, currency)}`}
                    </p>
                  </div>
                </div>

                <Button onClick={() => setStep(2)} className="w-full h-16 rounded-2xl font-bold text-xl shadow-sm transition-all hover:scale-[1.02]">
                  Next Step
                </Button>
              </div>
            )}

            {/* Step 2: Payment Method */}
            {step === 2 && (
              <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="space-y-2">
                  <h3 className="text-2xl font-bold tracking-tight">Payment Method</h3>
                  <p className="text-sm font-medium text-muted-foreground">Choose your preferred way to pay.</p>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {canPayWithPaystack && (
                    <button
                      onClick={startPaystackCheckout}
                      disabled={isProcessing}
                      className="flex items-center justify-between p-6 rounded-3xl border border-primary/30 bg-primary/5 hover:border-primary transition-all text-left group disabled:opacity-50"
                    >
                      <div className="flex items-center gap-4">
                        <div className="h-12 w-12 rounded-2xl bg-primary text-white flex items-center justify-center">
                          <Landmark className="h-6 w-6" />
                        </div>
                        <div>
                          <p className="font-bold text-lg">Pay online</p>
                          <p className="text-xs text-muted-foreground">Card, bank transfer or USSD, secured by Paystack. Recorded instantly.</p>
                        </div>
                      </div>
                      {isProcessing && paymentMethod === 'Paystack' ? (
                        <div className="h-5 w-5 border border-primary border-t-transparent animate-spin rounded-full" />
                      ) : (
                        <CheckCircle className="h-6 w-6 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                      )}
                    </button>
                  )}

                  {canPayWithStripe && (
                    <button
                      onClick={() => {
                        setPaymentMethod('Stripe');
                        initStripePayment();
                      }}
                      disabled={isProcessing}
                      className="flex items-center justify-between p-6 rounded-3xl border border-muted/10 hover:border-primary hover:bg-primary/5 transition-all text-left group disabled:opacity-50"
                    >
                      <div className="flex items-center gap-4">
                        <div className="h-12 w-12 rounded-2xl bg-muted/10 flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-colors">
                          <CreditCard className="h-6 w-6" />
                        </div>
                        <div>
                          <p className="font-bold text-lg">Pay with Card</p>
                          <p className="text-xs text-muted-foreground">Secure payment via Stripe (Visa, Mastercard, etc.)</p>
                        </div>
                      </div>
                      {isProcessing && paymentMethod === 'Stripe' ? (
                        <div className="h-5 w-5 border border-primary border-t-transparent animate-spin rounded-full" />
                      ) : (
                        <CheckCircle className="h-6 w-6 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                      )}
                    </button>
                  )}

                  <button
                    onClick={() => {
                      setPaymentMethod('Offline');
                      setStep(3);
                    }}
                    className="flex items-center justify-between p-6 rounded-3xl border border-muted/10 hover:border-primary hover:bg-primary/5 transition-all text-left group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="h-12 w-12 rounded-2xl bg-muted/10 flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-colors">
                        <Building className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="font-bold text-lg">Direct / Offline Payment</p>
                        <p className="text-xs text-muted-foreground">Pay the landlord yourself. Lodger cannot refund or recover offline payments.</p>
                      </div>
                    </div>
                    <CheckCircle className="h-6 w-6 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
                </div>

                <Button variant="ghost" onClick={() => setStep(1)} className="w-full h-12 rounded-2xl font-bold text-muted-foreground">
                  Go Back
                </Button>
              </div>
            )}

            {/* Step 3: Payment Details (Offline or Stripe) */}
            {step === 3 && (
              <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
                {paymentMethod === 'Offline' ? (
                  <>
                    <div className="space-y-2">
                      <h3 className="text-2xl font-bold tracking-tight">Offline Payment</h3>
                      <p className="text-sm font-medium text-muted-foreground">Follow these steps to complete your offline transaction.</p>
                    </div>

                    <div className="p-8 rounded-3xl bg-primary/5 space-y-6 border border-primary/10 text-center">
                      <div className="relative inline-block">
                        <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full scale-150" />
                        <Building className="h-12 w-12 text-primary relative" />
                      </div>
                      <div className="space-y-2">
                        <p className="font-bold text-lg">Direct Payment Instructions</p>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          Please reach out to your landlord directly via the <b>Messages</b> tab or their provided contact details to arrange the payment.
                        </p>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
                      <p className="text-xs font-bold text-amber-700 leading-relaxed text-center">
                        Note: Your receipt will be verified within 24 hours. Please contact your landlord directly to confirm the transfer.
                      </p>
                    </div>

                    <div className="space-y-4">
                      <Button
                        onClick={handleOfflinePayment}
                        disabled={isProcessing}
                        className="w-full h-16 rounded-2xl font-bold text-xl shadow-sm transition-all hover:scale-[1.02]"
                      >
                        {isProcessing ? "Submitting..." : "I Have Paid"}
                      </Button>
                      <Button variant="ghost" onClick={() => setStep(2)} className="w-full h-12 rounded-2xl font-bold text-muted-foreground">
                        Change Method
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-2">
                      <h3 className="text-2xl font-bold tracking-tight">Card Payment</h3>
                      <p className="text-sm font-medium text-muted-foreground">Enter your card details to complete the payment.</p>
                    </div>

                    <div className="p-1">
                      {clientSecret && (
                        <Elements stripe={getStripe()} options={{ clientSecret }}>
                          <StripeCheckoutForm
                            amount={totalAmount}
                            currency={currency}
                            onSuccess={handleStripeSuccess}
                          />
                        </Elements>
                      )}
                    </div>

                    <Button variant="ghost" onClick={() => setStep(2)} className="w-full h-12 rounded-2xl font-bold text-muted-foreground">
                      Change Method
                    </Button>
                  </>
                )}
              </div>
            )}

            {/* Step 4: Success */}
            {step === 4 && (
              <div className="flex flex-col items-center justify-center py-12 text-center space-y-8 animate-in zoom-in-95 duration-500">
                <div className="relative">
                  <div className="absolute inset-0 bg-green-500/20 blur-3xl rounded-full scale-150 animate-pulse" />
                  <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl bg-green-500 shadow-sm">
                    <CheckCircle className="h-12 w-12 text-white" />
                  </div>
                </div>
                <div className="space-y-4">
                  <h3 className="text-4xl font-bold tracking-tight">Payment Submitted!</h3>
                  <p className="text-lg font-medium text-muted-foreground/80 leading-relaxed max-w-sm mx-auto">
                    Your request for <span className="text-primary font-bold">{formatPrice(totalAmount, currency)}</span> is awaiting verification.
                  </p>
                </div>
                <Button onClick={handleFinish} className="w-full h-16 rounded-2xl font-bold text-xl shadow-sm transition-all hover:-translate-y-1">
                  Done
                </Button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}


