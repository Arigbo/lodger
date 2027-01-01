"use client";

import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SchoolCombobox } from "@/components/shared/school-combobox";
import { countries } from "@/data/countries";
import { motion } from "framer-motion";
import { MapPin } from "lucide-react";
import dynamic from "next/dynamic";
import type { PropertyForm } from "../../types";
import { campusCentre } from "@/lib/campus-locations";

const LocationPickerMap = dynamic(
  () => import("@/components/properties/location-picker-map"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[400px] w-full rounded-xl bg-muted animate-pulse border border-foreground/5" />
    ),
  },
);

interface LocationStepProps {
  form: PropertyForm;
  /** Set after someone tried to continue without a pin. */
  showPinError?: boolean;
}

export const LocationStep = ({ form, showPinError }: LocationStepProps) => {

  const lat = form.watch("lat");
  const lng = form.watch("lng");

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="space-y-8"
    >
      <div className="space-y-2">
        <h2 className="font-headline text-xl font-bold tracking-tight sm:text-2xl">
          Location
        </h2>
        <p className="text-sm text-muted-foreground">
          Tell students where the home is: the address, the nearest campus, and a pin on the map.
        </p>
      </div>

      <div className="space-y-8">
        <FormField
          control={form.control}
          name="address"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                Address
              </FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g. 12 Pedro Road, Akoka"
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Type it the way you would give directions. Include the area (Akoka, Choba, Alakahia…).
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <FormField
            control={form.control}
            name="country"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Country
                </FormLabel>
                <Select onValueChange={(v) => v && field.onChange(v)} /* Radix sends "" when the form resets */ value={field.value}>
                  <FormControl>
                    <SelectTrigger >
                      <SelectValue placeholder="Select Country" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent className="rounded-lg">
                    {countries.map((country) => (
                      <SelectItem key={country.iso2} value={country.name}>
                        {country.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="state"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  State
                </FormLabel>
                <FormControl>
                  <Input
                    placeholder="e.g. Lagos or Rivers"
                    {...field}
                   
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <FormField
            control={form.control}
            name="city"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  City or town
                </FormLabel>
                <FormControl>
                  <Input
                    placeholder="e.g. Lagos or Port Harcourt"
                    {...field}
                   
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="zip"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Postal code (optional)
                </FormLabel>
                <FormControl>
                  <Input
                    placeholder="Leave empty if you don't know it"
                    {...field}
                   
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </div>

      <div className="p-5 rounded-xl bg-primary/5 border border-primary/10 relative overflow-hidden group">
        <div className="absolute top-0 right-0 p-5 opacity-10 group-hover:scale-110 transition-transform duration-700">
          <MapPin className="h-20 w-20 text-primary" />
        </div>

        <FormField
          control={form.control}
          name="school"
          render={({ field }) => (
            <FormItem className="relative z-10">
              <FormLabel>Nearest campus</FormLabel>
              <FormControl>
                <div className="mt-4">
                  <SchoolCombobox
                    value={field.value}
                    onChange={field.onChange}
                  />
                </div>
              </FormControl>
              <FormDescription>
                Students search by campus, so pick the one closest to the home.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <div className="space-y-6">
        <LocationPickerMap
          lat={Number(lat) || 0}
          lng={Number(lng) || 0}
          showError={showPinError}
          near={campusCentre(form.watch("school"))}
          areaHint={[form.watch("city"), form.watch("state")].filter(Boolean).join(", ")}
          onChange={(newLat, newLng) => {
            form.setValue("lat", newLat, { shouldDirty: true });
            form.setValue("lng", newLng, { shouldDirty: true });
          }}
        />

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <FormField
            control={form.control}
            name="lat"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Latitude
                </FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="any"
                    placeholder="6.5244"
                    {...field}
                    value={field.value ?? ""}
                    onChange={(e) =>
                      field.onChange(
                        e.target.value === "" ? "" : parseFloat(e.target.value),
                      )
                    }
                   
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="lng"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Longitude
                </FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="any"
                    placeholder="3.3792"
                    {...field}
                    value={field.value ?? ""}
                    onChange={(e) =>
                      field.onChange(
                        e.target.value === "" ? "" : parseFloat(e.target.value),
                      )
                    }
                   
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </div>
    </motion.div>
  );
};
