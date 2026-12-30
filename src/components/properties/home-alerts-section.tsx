"use client";

import { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { BellRing, Loader2, Trash2 } from "lucide-react";
import { SectionCard } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useFirestore, useUser } from "@/firebase";
import { useAsyncResult } from "@/hooks/use-async-result";
import { useToast } from "@/hooks/use-toast";
import { alertPlaceLabel, describeAlert, type HomeAlert } from "@/lib/home-alerts";
import { deleteHomeAlert, listHomeAlerts, setHomeAlertActive } from "@/lib/home-alerts-store";
import { formatPrice } from "@/lib/utils";

const naira = (amount: number) => formatPrice(amount, "NGN");

/** Changes made here, laid over the list as it was loaded (no re-read after each tap). */
type Override = { active: boolean } | "deleted";

/** The student's "notify me when a home is listed" alerts: turn each off or delete it. */
export function HomeAlertsSection() {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const { data: loaded, isLoading, error } = useAsyncResult(user?.uid ?? null, (uid) => listHomeAlerts(firestore, uid));
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const alerts = (loaded ?? []).flatMap((a) => {
    const o = overrides[a.id];
    if (o === "deleted") return [];
    return [o ? { ...a, active: o.active } : a];
  });

  const toggle = async (alert: HomeAlert, active: boolean) => {
    setBusy(alert.id);
    try {
      await setHomeAlertActive(firestore, alert.id, active);
      setOverrides((o) => ({ ...o, [alert.id]: { active } }));
      toast({
        title: active ? "Alert is on" : "Alert is off",
        description: active
          ? `We'll notify you on Lodger when a home near ${alertPlaceLabel(alert)} is listed.`
          : `You won't hear about new homes near ${alertPlaceLabel(alert)} until you turn it back on.`,
      });
    } catch (e) {
      console.error("Updating home alert failed:", e);
      toast({ variant: "destructive", title: "Couldn't change the alert", description: "Check your connection and try again." });
    } finally {
      setBusy(null);
    }
  };

  const remove = async (alert: HomeAlert) => {
    setBusy(alert.id);
    try {
      await deleteHomeAlert(firestore, alert.id);
      setOverrides((o) => ({ ...o, [alert.id]: "deleted" }));
      toast({ title: "Alert deleted" });
    } catch (e) {
      console.error("Deleting home alert failed:", e);
      toast({ variant: "destructive", title: "Couldn't delete the alert", description: "Check your connection and try again." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div id="home-alerts" className="scroll-mt-24">
      <SectionCard
        title="Home alerts"
        description="We'll notify you here on Lodger when a new home matches."
        action={{ href: "/student/properties", label: "Browse homes" }}
      >
        {isLoading ? (
          <div className="flex items-center gap-2 px-5 py-6 text-sm text-muted-foreground" aria-busy="true">
            <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> Loading your alerts…
          </div>
        ) : error ? (
          <p className="px-5 py-6 text-sm text-muted-foreground">Couldn&apos;t load your alerts. Refresh the page to try again.</p>
        ) : alerts.length === 0 ? (
          <div className="flex items-start gap-3 px-5 py-6 text-sm text-muted-foreground">
            <BellRing aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <p>
              No alerts yet. When a search finds nothing near your school or area, tap <strong className="font-medium text-foreground">Notify me</strong> and
              we&apos;ll tell you here when a home is listed.{" "}
              <Link href="/student/properties" className="font-medium text-primary underline-offset-2 hover:underline">
                Search homes
              </Link>
            </p>
          </div>
        ) : (
          <ul className="divide-y">
            {alerts.map((alert) => {
              const summary = describeAlert(alert, naira);
              const place = alertPlaceLabel(alert);
              const switchId = `home-alert-${alert.id}`;
              return (
                <li key={alert.id} className="flex items-center gap-3 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <label htmlFor={switchId} className="block truncate text-sm font-medium text-foreground">
                      {summary}
                    </label>
                    <p className="text-xs text-muted-foreground">
                      {alert.active ? "On" : "Off"}
                      {alert.createdAt && !Number.isNaN(Date.parse(alert.createdAt)) ? ` · Since ${format(new Date(alert.createdAt), "d MMM yyyy")}` : ""}
                    </p>
                  </div>
                  <Switch
                    id={switchId}
                    checked={alert.active}
                    disabled={busy === alert.id}
                    onCheckedChange={(checked) => void toggle(alert, checked)}
                    aria-label={`Alert for homes near ${place}`}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="shrink-0 text-muted-foreground hover:text-destructive"
                    disabled={busy === alert.id}
                    onClick={() => void remove(alert)}
                    aria-label={`Delete alert for homes near ${place}`}
                  >
                    <Trash2 aria-hidden className="h-4 w-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
