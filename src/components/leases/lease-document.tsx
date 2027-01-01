import { format } from "date-fns";
import { CheckCircle2, Circle } from "lucide-react";
import { JourneyStepper } from "@/components/dashboard";
import { monthlyInstalment, rentLabel } from "@/lib/rent";
import { cn, formatPrice } from "@/lib/utils";
import type { LeaseAgreement, Property, UserContactDetails, UserProfile } from "@/types";

/** A party to the lease, with whatever private details the viewer may see. */
type Party = (UserProfile & Partial<UserContactDetails>) | null;

const fmt = (iso?: string) => (iso ? format(new Date(iso), "d MMMM yyyy") : "—");

export const LEASE_STEPS = ["Request accepted", "Tenant signs", "First rent", "Active"];

/** Index of the step the lease is on in LEASE_STEPS (LEASE_STEPS.length = done). */
export function leaseStage(lease: LeaseAgreement): number {
  if (lease.status !== "pending") return LEASE_STEPS.length;
  if (lease.tenantSigned) return 2;
  return 1;
}

export function LeaseProgress({ lease, className }: { lease: LeaseAgreement; className?: string }) {
  return <JourneyStepper className={className} steps={LEASE_STEPS} current={leaseStage(lease)} />;
}

type LeaseDocumentProps = {
  lease: LeaseAgreement;
  property: Property | null;
  landlord: Party;
  tenant: Party;
};

/** The agreement rendered as a printable document. */
export function LeaseDocument({ lease, property, landlord, tenant }: LeaseDocumentProps) {
  const parties = [
    { role: "Landlord", person: landlord, signed: lease.landlordSigned },
    { role: "Tenant", person: tenant, signed: lease.tenantSigned },
  ];

  return (
    <article id="lease-document" className="overflow-hidden rounded-2xl border bg-card shadow-sm print:border-0 print:shadow-none">
      <header className="border-b bg-muted/30 px-6 py-6 sm:px-10 print:bg-transparent">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Residential tenancy agreement</p>
        <h2 className="mt-1 font-headline text-xl font-bold sm:text-2xl">{property?.title ?? "Property"}</h2>
        <p className="text-sm text-muted-foreground">
          {[property?.location?.address, property?.location?.city, property?.location?.state].filter(Boolean).join(", ")}
        </p>
        <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          {[
            ["Starts", fmt(lease.startDate)],
            ["Ends", fmt(lease.endDate)],
            [
              property ? rentLabel(property) : "Rent",
              property
                ? `${formatPrice(property.price, property.currency)}${monthlyInstalment(property) !== null ? ` (or ${formatPrice(monthlyInstalment(property)!, property.currency)} a month)` : ""}`
                : "—",
            ],
            ["Reference", lease.id.slice(0, 8).toUpperCase()],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="max-h-[70vh] overflow-y-auto px-6 py-8 sm:px-10 print:max-h-none print:overflow-visible">
        <div className="whitespace-pre-wrap font-serif text-[15px] leading-relaxed text-foreground/90">{lease.leaseText}</div>
      </div>

      <footer className="grid gap-4 border-t px-6 py-6 sm:grid-cols-2 sm:px-10">
        {parties.map(({ role, person, signed }) => (
          <div key={role} className={cn("rounded-xl border p-4", signed ? "border-emerald-200 bg-emerald-50/60" : "border-dashed")}>
            <p className="text-xs font-medium text-muted-foreground">{role}</p>
            <p className={cn("mt-1 text-lg", signed ? "font-serif italic" : "text-muted-foreground")}>
              {signed ? person?.legalName || person?.name || role : "Not signed yet"}
            </p>
            <p className={cn("mt-2 flex items-center gap-1.5 text-xs", signed ? "text-emerald-700" : "text-muted-foreground")}>
              {signed ? <CheckCircle2 aria-hidden className="h-3.5 w-3.5" /> : <Circle aria-hidden className="h-3.5 w-3.5" />}
              {signed ? "Signed electronically" : "Awaiting signature"}
            </p>
          </div>
        ))}
      </footer>
    </article>
  );
}

/** Downloads the agreement text as a .txt file. */
export function downloadLeaseText(lease: LeaseAgreement, property: Property | null) {
  const blob = new Blob([lease.leaseText], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `Lease-${(property?.title ?? "agreement").replace(/[^\w-]+/g, "_")}-${format(new Date(), "yyyy-MM-dd")}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}
