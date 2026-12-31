"use client";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import React, { useState } from "react";
import { amenities as allAmenities } from "@/types";
import { MapPin, Info } from "lucide-react";
import { Input } from "@/components/ui/input";
import { countries } from "@/data/countries";
import { PROPERTY_TYPES } from "@/types/property-types";
import { Combobox } from "@/components/ui/combobox";
import { SchoolCombobox } from "@/components/shared/school-combobox";
import { cn, formatPrice } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** Quick "up to" budgets per month, per currency. */
const BUDGETS: Record<string, number[]> = {
  NGN: [30000, 50000, 100000, 200000],
  GHS: [1000, 2000, 4000],
  USD: [200, 500, 1000],
};

export type FilterState = {
  country?: string;
  state?: string;
  city?: string;
  school?: string;
  price?: number;
  propertyType?: string;
  bedrooms?: string;
  bathrooms?: string;
  amenities?: string[];
  useCurrentLocation?: boolean;
};

type SearchFiltersProps = {
  onFilterChange: (filters: FilterState) => void;
  initialFilters?: FilterState;
  onLocationSuccess: (coords: { lat: number; lng: number }) => void;
  schoolsInArea?: string[] | null;
  availableStates: string[];
  userCurrency?: string;
  className?: string;
};

export default function SearchFilters({
  onFilterChange,
  initialFilters,
  onLocationSuccess,
  schoolsInArea,
  availableStates,
  userCurrency = "NGN",
  className,
}: SearchFiltersProps) {
  const { toast } = useToast();
  const [filters, setFilters] = useState<FilterState>(initialFilters || {});

  // Re-sync local state when the parent passes new filters (adjusted during
  // render rather than in an effect).
  const [syncedFrom, setSyncedFrom] = useState(initialFilters);
  if (initialFilters && syncedFrom !== initialFilters) {
    setSyncedFrom(initialFilters);
    setFilters(initialFilters);
  }
  const budgets = BUDGETS[userCurrency] ?? BUDGETS.NGN;

  const handleInputChange = <K extends keyof FilterState>(field: K, value: FilterState[K]) => {
    const newFilters = { ...filters, [field]: value };
    // If a manual location filter is changed, turn off `useCurrentLocation`
    if (["country", "state", "city", "school"].includes(field)) {
      newFilters.useCurrentLocation = false;
    }
    setFilters(newFilters);
    // Auto-apply filters immediately. No price limit unless the student sets one.
    onFilterChange(newFilters);
  };

  const handleAmenityChange = (amenity: string, checked: boolean) => {
    const currentAmenities = filters.amenities || [];
    const newAmenities = checked
      ? [...currentAmenities, amenity]
      : currentAmenities.filter((a) => a !== amenity);
    handleInputChange("amenities", newAmenities);
  };


  const handleCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          onLocationSuccess({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        (error) => {
          console.error("Geolocation error:", error);
          toast({
            variant: "destructive",
            title: "Couldn't get your location",
            description: "Allow location access in your browser, then try again.",
          });
          // Reset location state if it fails
          const newFilters = { ...filters, useCurrentLocation: false };
          setFilters(newFilters);
          onFilterChange(newFilters);
        },
      );
    } else {
      toast({ variant: "destructive", title: "Location isn't available in this browser" });
    }
  };

  return (
    <div className={cn("grid gap-6", className)}>
        <div className="grid gap-2">
          <Label htmlFor="country">Country</Label>
          <Combobox
            options={countries.map((c) => ({ label: c.name, value: c.name }))}
            value={filters.country}
            onChange={(value) => handleInputChange("country", value)}
            placeholder="Select Country"
            disabled={filters.useCurrentLocation}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="grid gap-2">
            <Label htmlFor="state">State</Label>
            <Combobox
              options={
                filters.country
                  ? countries
                      .find((c) => c.name === filters.country)
                      ?.states.map((s) => ({ label: s.name, value: s.name })) ||
                    []
                  : availableStates.map((s) => ({ label: s, value: s }))
              }
              value={filters.state}
              onChange={(value) => handleInputChange("state", value)}
              placeholder="Select State"
              disabled={filters.useCurrentLocation}
              emptyText={
                filters.country
                  ? "No states found"
                  : "Select a country or use existing properties"
              }
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="city">City or area</Label>
            <Input
              id="city"
              placeholder="e.g. Akoka, Choba"
              value={filters.city || ""}
              onChange={(e) => handleInputChange("city", e.target.value)}
              disabled={filters.useCurrentLocation}
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="school">School</Label>
          <div className="flex gap-2">
            <div className="flex-grow">
              {schoolsInArea !== null ? (
                <Combobox
                  options={(schoolsInArea || []).map((school) => ({
                    label: school,
                    value: school,
                  }))}
                  value={filters.school}
                  onChange={(value) => handleInputChange("school", value)}
                  placeholder="Select School"
                  disabled={
                    filters.useCurrentLocation &&
                    (schoolsInArea?.length || 0) === 0
                  }
                  emptyText="No schools found in this area."
                />
              ) : (
                <SchoolCombobox
                  value={filters.school}
                  onChange={(value) => handleInputChange("school", value)}
                  placeholder="Select School"
                  disabled={filters.useCurrentLocation}
                />
              )}
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={handleCurrentLocation}
            >
              <MapPin className="h-4 w-4" />
              <span className="sr-only">Use current location</span>
            </Button>
          </div>
          {filters.useCurrentLocation && (
            <p className="text-xs text-primary">Showing properties near you.</p>
          )}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="max-rent">Most you can pay a month</Label>
          <div className="relative">
            <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
              {formatPrice(0, userCurrency).replace(/[\d.,\s]/g, "")}
            </span>
            <Input
              id="max-rent"
              type="number"
              inputMode="numeric"
              min={0}
              step={5000}
              placeholder="Any price"
              value={filters.price ?? ""}
              onChange={(e) => handleInputChange("price", e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)))}
              className="pl-8"
              aria-describedby="max-rent-hint"
            />
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick budgets">
            {budgets.map((amount) => (
              <button
                key={amount}
                type="button"
                aria-pressed={filters.price === amount}
                onClick={() => handleInputChange("price", filters.price === amount ? undefined : amount)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs transition-colors",
                  filters.price === amount ? "border-foreground bg-foreground text-background" : "hover:bg-accent",
                )}
              >
                Up to {formatPrice(amount, userCurrency)}/month
              </button>
            ))}
          </div>
          <p id="max-rent-hint" className="text-xs text-muted-foreground">
            Rent per month. Homes let by the year count at a twelfth of the yearly rent, so {formatPrice(budgets[1] * 12, userCurrency)} a year
            counts as {formatPrice(budgets[1], userCurrency)} a month. Lodger charges students nothing on top. Leave empty for any price.
          </p>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="property-type">Property Type</Label>
          <Select
            value={filters.propertyType ?? "any"}
            onValueChange={(value) => handleInputChange("propertyType", value)}
          >
            <SelectTrigger id="property-type">
              <SelectValue placeholder="Any" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">Any</SelectItem>
              {PROPERTY_TYPES.map((type) => (
                <SelectItem
                  key={type.value}
                  value={type.value}
                  className="group"
                >
                  <div className="flex items-center justify-between w-full gap-2 min-w-[120px]">
                    <span>{type.label}</span>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div
                          role="button"
                          className="p-1 hover:bg-muted rounded-full transition-colors opacity-50 group-hover:opacity-100"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                        >
                          <Info className="h-3 w-3" />
                        </div>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-[200px] font-bold text-xs text-primary p-4 rounded-xl border">
                        <p>{type.description}</p>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="grid gap-2">
            <Label htmlFor="bedrooms">Beds</Label>
            <Select
              value={filters.bedrooms ?? "any"}
              onValueChange={(value) => handleInputChange("bedrooms", value)}
            >
              <SelectTrigger id="bedrooms">
                <SelectValue placeholder="Any" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any</SelectItem>
                <SelectItem value="1">1</SelectItem>
                <SelectItem value="2">2</SelectItem>
                <SelectItem value="3">3</SelectItem>
                <SelectItem value="4">4+</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="bathrooms">Baths</Label>
            <Select
              value={filters.bathrooms ?? "any"}
              onValueChange={(value) => handleInputChange("bathrooms", value)}
            >
              <SelectTrigger id="bathrooms">
                <SelectValue placeholder="Any" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any</SelectItem>
                <SelectItem value="1">1</SelectItem>
                <SelectItem value="2">2</SelectItem>
                <SelectItem value="3+">3+</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid gap-2">
          <Label>Amenities</Label>
          <div className="grid grid-cols-2 gap-2">
            {allAmenities.slice(0, 6).map((amenity) => (
              <div key={amenity} className="flex items-center space-x-2">
                <Checkbox
                  id={amenity.toLowerCase().replace(/[\s-]/g, "")}
                  checked={Boolean(filters.amenities?.includes(amenity))}
                  onCheckedChange={(checked) =>
                    handleAmenityChange(amenity, !!checked)
                  }
                />
                <Label
                  htmlFor={amenity.toLowerCase().replace(/[\s-]/g, "")}
                  className="text-sm font-normal"
                >
                  {amenity}
                </Label>
              </div>
            ))}
          </div>
        </div>
    </div>
  );
}
