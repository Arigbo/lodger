import React from "react";
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { UseFormReturn } from "react-hook-form";
import { EditFormValues } from "@/app/landlord/properties/[id]/edit/edit-schemas";

interface RulesSectionProps {
  form: UseFormReturn<EditFormValues>;
}

export const RulesSection: React.FC<RulesSectionProps> = ({ form }) => {
  return (
    <div className="space-y-6">

      <FormField
        control={form.control}
        name="rules"
        render={({ field }) => (
          <FormItem>
            <FormLabel>House rules</FormLabel>
            <FormControl>
              <Textarea
                placeholder={"No smoking indoors\nQuiet hours 10pm to 6am\nVisitors leave by 9pm"}
                {...field}
                className="min-h-[120px]"
              />
            </FormControl>
            <FormDescription>Put each rule on its own line.</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
};
