"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { BellRing, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFirestore, useUser } from "@/firebase";
import { useToast } from "@/hooks/use-toast";
import { alertKey, alertPlaceLabel, describeAlert, type HomeAlertCriteria } from "@/lib/home-alerts";
import { saveHomeAlert } from "@/lib/home-alerts-store";
import { withRedirect } from "@/lib/redirects";
import { cn, formatPrice } from "@/lib/utils";

const naira = (amount: number) => formatPrice(amount, "NGN");
const MANAGE_HREF = "/student/bookmarks#home-alerts";

type Status = "saving" | "saved";

/**
 * Who can be offered an alert and how: students save it in one tap,
 * signed-out visitors sign up first, landlords (and anyone else) see nothing.
 */
export function useHomeAlert(criteria: HomeAlertCriteria | null) {
  const { user, role, isUserLoading } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [statusByKey, setStatusByKey] = useState<Record<string, Status>>({});
  const key = criteria ? alertKey(criteria) : null;
  const status = key ? statusByKey[key] : undefined;

  const audience: "student" | "visitor" | null = isUserLoading ? null : role === "student" ? "student" : !user ? "visitor" : null;

  const save = async () => {
    if (!criteria || !key || !user || role !== "student" || status) return;
    setStatusByKey((s) => ({ ...s, [key]: "saving" }));
    try {
      const result = await saveHomeAlert(firestore, user.uid, criteria);
      setStatusByKey((s) => ({ ...s, [key]: "saved" }));
      toast({
        title: result === "already-on" ? "You already have this alert" : "Alert is on",
        description: `We'll notify you on Lodger when a home near ${alertPlaceLabel(criteria)} is listed. Manage alerts in Saved homes.`,
      });
    } catch (error) {
      console.error("Saving home alert failed:", error);
      setStatusByKey((s) => {
        const next = { ...s };
        delete next[key];
        return next;
      });
      toast({ variant: "destructive", title: "Couldn't turn on the alert", description: "Check your connection and try again." });
    }
  };

  return { audience, ready: !isUserLoading, status, save };
}

type OfferProps = {
  criteria: HomeAlertCriteria;
  alert: ReturnType<typeof useHomeAlert>;
  /** Where a signed-out visitor comes back to after signing up or in. */
  returnTo: string;
};

function VisitorLinks({ returnTo, compact }: { returnTo: string; compact?: boolean }) {
  const signupHref = withRedirect("/auth/signup?type=student", returnTo);
  const loginHref = withRedirect("/auth/login", returnTo);
  if (compact) {
    return (
      <Link href={signupHref} className="font-medium text-primary underline-offset-2 hover:underline">
        Get notified about new homes like these
      </Link>
    );
  }
  return (
    <div className="flex flex-col items-center gap-2">
      <Button asChild className="rounded-xl">
        <Link href={signupHref}>
          <BellRing aria-hidden className="h-4 w-4" />
          Sign up to get notified
        </Link>
      </Button>
      <p className="text-xs text-muted-foreground">
        Have an account?{" "}
        <Link href={loginHref} className="font-medium text-primary underline-offset-2 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}

/** Shown instead of "No homes match": the search, kept as an alert. */
export function HomeAlertCard({ criteria, alert, returnTo, secondaryAction }: OfferProps & { secondaryAction?: ReactNode }) {
  const place = alertPlaceLabel(criteria);
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card/50 px-6 py-12 text-center">
      <div className="rounded-2xl bg-primary/10 p-3 text-primary">
        <BellRing aria-hidden className="h-6 w-6" />
      </div>
      <h2 className="mt-4 text-base font-semibold text-foreground">No homes near {place} yet</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Get notified when one is listed. We&apos;ll notify you on Lodger, so you don&apos;t have to keep checking.
      </p>
      <p className="mt-2 max-w-sm text-xs text-muted-foreground">{describeAlert(criteria, naira)}</p>
      <div className="mt-6 flex flex-col items-center gap-3">
        {alert.audience === "student" &&
          (alert.status === "saved" ? (
            <p className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
              <Check aria-hidden className="h-4 w-4 text-primary" />
              Alert is on.{" "}
              <Link href={MANAGE_HREF} className="text-primary underline-offset-2 hover:underline">
                Manage alerts
              </Link>
            </p>
          ) : (
            <Button
              className="rounded-xl"
              onClick={() => void alert.save()}
              disabled={alert.status === "saving"}
              aria-label={`Notify me when a home near ${place} is listed`}
            >
              {alert.status === "saving" ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : <BellRing aria-hidden className="h-4 w-4" />}
              Notify me
            </Button>
          ))}
        {alert.audience === "visitor" && <VisitorLinks returnTo={returnTo} />}
        {secondaryAction}
      </div>
    </div>
  );
}

/** A quiet line next to results: more homes like these, when they're listed. */
export function HomeAlertLink({ criteria, alert, returnTo, className }: OfferProps & { className?: string }) {
  if (!alert.audience) return null;
  const place = alertPlaceLabel(criteria);
  return (
    <p className={cn("flex items-center gap-1.5 text-sm", className)}>
      <BellRing aria-hidden className="h-4 w-4 shrink-0 text-primary" />
      {alert.audience === "visitor" ? (
        <VisitorLinks returnTo={returnTo} compact />
      ) : alert.status === "saved" ? (
        <span>
          Alert is on for homes near {place}.{" "}
          <Link href={MANAGE_HREF} className="font-medium text-primary underline-offset-2 hover:underline">
            Manage
          </Link>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => void alert.save()}
          disabled={alert.status === "saving"}
          aria-label={`Get notified about new homes near ${place} like these`}
          className="font-medium text-primary underline-offset-2 hover:underline disabled:opacity-60"
        >
          {alert.status === "saving" ? "Turning on alert…" : "Get notified about new homes like these"}
        </button>
      )}
    </p>
  );
}
