"use client";

import type { Control, FieldValues, Path } from "react-hook-form";
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type RentTermsValues = FieldValues & { rentPeriod?: "month" | "year"; cautionFee?: number | ""; leaseMonths?: number };

/**
 * How rent is paid, the caution fee and the lease length: the three things
 * students asked every landlord before requesting (yearly rent is the norm
 * near Nigerian campuses).
 */
export function RentTermsFields<T extends RentTermsValues>({ control, currencySymbol }: { control: Control<T>; currencySymbol: string }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
      <FormField
        control={control}
        name={"rentPeriod" as Path<T>}
        render={({ field }) => (
          <FormItem>
            <FormLabel>Rent is paid</FormLabel>
            <Select value={field.value ?? "month"} onValueChange={(v) => v && field.onChange(v)}>
              <FormControl>
                <SelectTrigger className="h-11 bg-background">
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="year">Yearly</SelectItem>
                <SelectItem value="month">Monthly</SelectItem>
              </SelectContent>
            </Select>
            <FormDescription>The price above is for this period.</FormDescription>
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
              <div className="relative">
                <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                  {currencySymbol}
                </span>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="0"
                  {...field}
                  value={field.value ?? ""}
                  className="h-11 bg-background pl-10"
                />
              </div>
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
  );
}
