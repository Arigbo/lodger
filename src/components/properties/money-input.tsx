"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { caretAfterDigits, formatAmountInput, parseAmountInput } from "@/lib/money";
import { cn } from "@/lib/utils";

type MoneyInputProps = Omit<React.ComponentProps<"input">, "value" | "onChange" | "type"> & {
  value: number | string | null | undefined;
  onChange: (value: number | "") => void;
  /** Currency symbol shown before the amount, e.g. "₦". */
  symbol?: string;
  /** Shown after the amount, e.g. "per year". */
  suffix?: string;
};

/** A price box that shows thousands separators ("650,000") and gives the form a number. */
export const MoneyInput = React.forwardRef<HTMLInputElement, MoneyInputProps>(
  ({ value, onChange, symbol, suffix, className, ...props }, ref) => {
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const input = e.target;
      const caret = input.selectionStart ?? input.value.length;
      const digitsBefore = input.value.slice(0, caret).replace(/[^\d]/g, "").length;
      const next = parseAmountInput(input.value.replace(/\./g, ""));
      onChange(next);
      // Keep the caret after the same digit once commas move.
      requestAnimationFrame(() => {
        if (document.activeElement !== input) return;
        const pos = caretAfterDigits(input.value, digitsBefore);
        input.setSelectionRange(pos, pos);
      });
    };

    return (
      <div className="relative">
        {symbol && (
          <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
            {symbol}
          </span>
        )}
        <Input
          ref={ref}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={formatAmountInput(value)}
          onChange={handleChange}
          className={cn(symbol && "pl-10", suffix && "pr-24", className)}
          {...props}
        />
        {suffix && (
          <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
            {suffix}
          </span>
        )}
      </div>
    );
  },
);
MoneyInput.displayName = "MoneyInput";
