"use client";

import { useWatch, type Control, type FieldValues, type Path } from "react-hook-form";
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { MoneyInput } from "@/components/properties/money-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { monthlyInstalment } from "@/lib/rent";
import { formatPrice } from "@/lib/utils";

type RentTermsValues = FieldValues & {
  rentPeriod?: "month" | "year";
  monthlyInstalments?: boolean;
  cautionFee?: number | "";
  leaseMonths?: number;
  price?: number | string;
  currency?: string;
};

/**
 * How rent is paid, the caution fee and the lease length: the three things
 * students asked every landlord before requesting (yearly rent is the norm
 * near Nigerian campuses). For yearly rent, the landlord also chooses whether
 * students may pay it in monthly instalments.
 */
export function RentTermsFields<T extends RentTermsValues>({ control, currencySymbol }: { control: Control<T>; currencySymbol: string }) {
  const [rentPeriod, price, currency] = useWatch({
    control,
    name: ["rentPeriod", "price", "currency"] as Path<T>[],
  }) as unknown as [RentTermsValues["rentPeriod"], RentTermsValues["price"], RentTermsValues["currency"]];
  const example = monthlyInstalment({ price: Number(price) || 0, rentPeriod: "year", monthlyInstalments: true });
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <FormField
          control={control}
          name={"rentPeriod" as Path<T>}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Rent is paid</FormLabel>
              {/* No default: landlords near campus quote both, so they choose. */}
              <Select value={field.value ?? ""} onValueChange={(v) => v && field.onChange(v)}>
                <FormControl>
                  <SelectTrigger className="h-11 bg-background">
                    <SelectValue placeholder="Choose…" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="year">Yearly (per year)</SelectItem>
                  <SelectItem value="month">Monthly (per month)</SelectItem>
                </SelectContent>
              </Select>
              <FormDescription>The rent you entered is for this period.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name={"cautionFee" as Path<T>}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Caution fee (refundable)</FormLabel>
              <FormControl>
                <MoneyInput
                  name={field.name}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  symbol={currencySymbol}
                  placeholder="0"
                  className="h-11 bg-background"
                />
              </FormControl>
              <FormDescription>Leave empty if there is none.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name={"leaseMonths" as Path<T>}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Lease length</FormLabel>
              <Select value={String(field.value ?? 12)} onValueChange={(v) => v && field.onChange(Number(v))}>
                <FormControl>
                  <SelectTrigger className="h-11 bg-background">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {[6, 12, 24].map((m) => (
                    <SelectItem key={m} value={String(m)}>
                      {m === 6 ? "6 months" : m === 12 ? "1 year" : "2 years"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      {rentPeriod === "year" && (
        <FormField
          control={control}
          name={"monthlyInstalments" as Path<T>}
          render={({ field }) => (
            <FormItem className="flex flex-row items-start justify-between gap-4 rounded-lg border bg-background p-4">
              <div className="space-y-1">
                <FormLabel>Accept monthly instalments</FormLabel>
                <FormDescription>
                  Students can pay one twelfth of the yearly rent each month
                  {example !== null ? ` (${formatPrice(example, currency || "NGN")} a month)` : ""} instead of the whole year at once. They can
                  still pay by the year.
                </FormDescription>
              </div>
              <FormControl>
                <Switch checked={field.value === true} onCheckedChange={field.onChange} onBlur={field.onBlur} ref={field.ref} />
              </FormControl>
            </FormItem>
          )}
        />
      )}
    </div>
  );
}
