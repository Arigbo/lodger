"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useForm, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  } from "@/components/ui/card";
import {
  FormControl,
  FormField,
  FormDescription,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Combobox } from "@/components/ui/combobox";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  UploadCloud,
  UserCircle,
  Loader2,
  X,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useAuth, useFirestore } from "@/firebase/provider";
import { useToast } from "@/hooks/use-toast";
import { initiateEmailSignUp, createOwnProfile } from "@/firebase";
import { countries } from "@/data/countries";
import { SchoolCombobox } from "@/components/shared/school-combobox";
import { sendNotification } from "@/lib/notifications";
import { getErrorMessage, getErrorCode } from "@/lib/errors";
import { REFERRAL_DETAIL_PROMPT, REFERRAL_SOURCES, type ReferralSource } from "@/config/referral-sources";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { pickRedirect, withRedirect } from "@/lib/redirects";
import { uploadProfileImage } from "@/firebase/storage";
import { getCurrencyByCountry } from "@/lib/currencies";
import { isValidPhone, PHONE_ERROR, PHONE_EXAMPLE } from "@/lib/phone";

const formSchema = z
  .object({
    userType: z.enum(["student", "landlord"]),
    name: z.string().optional(), // Display Name
    legalName: z.string().optional(), // Full Legal Name
    firstName: z.string().optional(), // For landlords
    lastName: z.string().optional(), // For landlords
    email: z.string().email("Invalid email address."),
    password: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string(),
    phone: z.string().trim().refine(isValidPhone, PHONE_ERROR),
    whatsappUrl: z
      .string()
      .url("Please enter a valid URL.")
      .optional()
      .or(z.literal("")),
    twitterUrl: z
      .string()
      .url("Please enter a valid URL.")
      .optional()
      .or(z.literal("")),
    country: z.string().optional(),
    state: z.string().optional(),
    school: z.string().optional(),
    referralSource: z.string().min(1, "Tell us how you heard about Lodger."),
    referralDetail: z.string().max(80).optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  })
  .refine(
    (data) => {
      if (data.userType === "student")
        return !!data.name && data.name.length >= 2;
      return true;
    },
    { message: "Name must be at least 2 characters.", path: ["name"] },
  )
  .refine(
    (data) => {
      if (data.userType === "student")
        return !!data.legalName && data.legalName.length >= 2;
      return true;
    },
    { message: "Legal Name is required.", path: ["legalName"] },
  )
  .refine(
    (data) => {
      if (data.userType === "landlord")
        return !!data.firstName && data.firstName.length >= 2;
      return true;
    },
    { message: "First Name is required.", path: ["firstName"] },
  )
  .refine(
    (data) => {
      if (data.userType === "landlord")
        return !!data.lastName && data.lastName.length >= 2;
      return true;
    },
    { message: "Last Name is required.", path: ["lastName"] },
  )
  .refine(
    (data) => {
      if (data.userType === "student") return !!data.country;
      return true;
    },
    { message: "Country is required.", path: ["country"] },
  )
  .refine(
    (data) => {
      if (data.userType === "student") return !!data.state;
      return true;
    },
    { message: "State is required.", path: ["state"] },
  )
  .refine(
    (data) => data.referralSource !== "ambassador" || (data.referralDetail?.trim().length ?? 0) >= 2,
    { message: "Enter your ambassador's name.", path: ["referralDetail"] },
  )
  .refine(
    (data) => {
      if (data.userType === "student") return !!data.school;
      return true;
    },
    { message: "School is required.", path: ["school"] },
  );

type FormValues = z.infer<typeof formSchema>;

export default function SignupPage() {
  const [currentStep, setCurrentStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [profileImage, setProfileImage] = useState<File | null>(null);
  const [profileImagePreview, setProfileImagePreview] = useState<string | null>(
    null,
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const auth = useAuth();
  const firestore = useFirestore(); // Get Firestore instance
  const { toast } = useToast();
  const [states, setStates] = useState<{ name: string }[]>([]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      userType: "student",
      name: "",
      legalName: "",
      email: "",
      password: "",
      confirmPassword: "",
      referralSource: "",
      referralDetail: "",
      // Lodger is for Nigeria first; anyone elsewhere can still change it.
      country: "Nigeria",
    },
  });

  const { setError, watch } = form;

  // Preselect the account type from links such as /auth/signup?type=landlord,
  // and remember ?redirect= (e.g. a search started signed out) for afterwards.
  const [redirect, setRedirect] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const type = params.get("type");
    if (type === "landlord" || type === "student") form.setValue("userType", type);
    // Read once after mount: the page is pre-rendered without the query string.
    setRedirect(params.get("redirect"));
  }, [form]);
  const userType = watch("userType");
  const countryValue = watch("country");
  const stateValue = watch("state");

  useEffect(() => {
    if (countryValue) {
      const countryData = countries.find((c) => c.name === countryValue);
      setStates(countryData?.states || []);
    } else {
      setStates([]);
    }
  }, [countryValue]);

  const steps =
    userType === "student"
      ? [
          { id: 1, name: "Choose Account Type", fields: ["userType"] },
          {
            id: 2,
            name: "Account Details",
            fields: [
              "name",
              "legalName",
              "email",
              "password",
              "confirmPassword",
            ],
          },
          {
            id: 3,
            name: "Location & Contact",
            fields: ["country", "state", "school", "phone", "referralSource", "referralDetail"],
          },
          { id: 4, name: "Profile Picture (Optional)", fields: [] },
        ]
      : [
          { id: 1, name: "Choose Account Type", fields: ["userType"] },
          {
            id: 2,
            name: "Account Details",
            fields: [
              "firstName",
              "lastName",
              "email",
              "password",
              "confirmPassword",
            ],
          },
          {
            id: 3,
            name: "Location & Contact",
            fields: ["country", "state", "phone", "whatsappUrl", "twitterUrl", "referralSource", "referralDetail"],
          },
          { id: 4, name: "Profile Picture (Optional)", fields: [] },
        ];
  const totalSteps = steps.length;

  const nextStep = async () => {
    const fields = steps[currentStep - 1].fields;
    const output = await form.trigger(fields as (keyof FormValues)[], {
      shouldFocus: true,
    });

    if (!output) return;

    // The schema's "passwords match" check only runs once every field is valid,
    // so check it here too or the step lets mismatched passwords through.
    if (fields.includes("confirmPassword") && form.getValues("password") !== form.getValues("confirmPassword")) {
      form.setError("confirmPassword", { type: "manual", message: "Passwords don't match" }, { shouldFocus: true });
      return;
    }

    if (currentStep < totalSteps) {
      setCurrentStep((step) => step + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep((step) => step - 1);
    }
  };

  const handleProfileImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast({
        variant: "destructive",
        title: "Invalid file type",
        description: "Please upload a valid image file.",
      });
      return;
    }

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        variant: "destructive",
        title: "Image too large",
        description: "Please upload an image smaller than 5MB.",
      });
      return;
    }

    setProfileImage(file);

    // Create preview URL
    const reader = new FileReader();
    reader.onloadend = () => {
      setProfileImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const removeProfileImage = () => {
    setProfileImage(null);
    setProfileImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const onSubmit = async (values: FormValues) => {
    // Prevent premature submission if triggered (e.g., by Enter key) before the final step
    if (currentStep < totalSteps) {
      setCurrentStep((step) => step + 1);
      return;
    }

    if (!auth || !firestore) {
      toast({
        variant: "destructive",
        title: "System Error",
        description: "Firebase services are not available.",
      });
      return;
    }

    try {
      // 1. Initiate sign up (creates auth user)
      const userCredential = await initiateEmailSignUp(
        auth,
        values.email,
        values.password,
      );
      const uid = userCredential.user.uid;

      // 2. Upload profile image if provided
      let profileImageUrl = null;
      if (profileImage) {
        try {
          profileImageUrl = await uploadProfileImage(null, uid, profileImage);
        } catch (uploadError) {
          console.error("Error uploading profile image:", uploadError);
          // Continue with registration even if image upload fails
          toast({
            title: "Profile created",
            description:
              "Account created but profile picture upload failed. You can upload it later.",
          });
        }
      }

      // 3. Create Firestore User Document directly
      const userData = {
        id: uid,
        name:
          values.userType === "landlord"
            ? `${values.firstName} ${values.lastName}`
            : values.name,
        legalName:
          values.userType === "landlord"
            ? `${values.firstName} ${values.lastName}`
            : values.legalName,
        email: values.email,
        role: values.userType,
        profileImageUrl: profileImageUrl,
        country: values.country || null,
        state: values.state || null,
        currency: getCurrencyByCountry(values.country || "Nigeria"),
        school: values.school || null,
        phone: values.phone || null,
        whatsappUrl: values.whatsappUrl || null,
        twitterUrl: values.twitterUrl || null,
        referralSource: values.referralSource,
        referralDetail: values.referralDetail?.trim() || null,
        bio: "",
        createdAt: new Date().toISOString(),
      };

      // Public fields go to users/{uid}; email, phone and legal name to the
      // owner-only users/{uid}/private/details.
      await createOwnProfile(firestore, uid, userData);

      await sendNotification({
        toUserId: uid,
        type: "WELCOME",
        firestore,
        link: `/${values.userType}/account`,
      });

      // Creating the account already signed them in: go straight to their dashboard,
      // or back to where they started (e.g. a home alert they asked for).
      toast({
        title: "Welcome to Lodger",
        description: values.userType === "landlord" ? "Your account is ready. Add your first property when you're ready." : "Your account is ready. Start browsing homes.",
      });

      router.push(pickRedirect(redirect, `/${values.userType}`));
    } catch (error) {
      console.error("Signup error:", error);
      if (getErrorCode(error) === "auth/email-already-in-use") {
        setError("email", {
          type: "manual",
          message:
            "This email address is already in use. Please try another one.",
        });
        setCurrentStep(2); // Go back to the relevant step
      } else if (getErrorCode(error)?.includes("permission-denied")) {
        toast({
          variant: "destructive",
          title: "Access Denied",
          description:
            "Your account was authenticated but we couldn't create your profile due to permission rules. Please contact support.",
        });
      } else {
        // Ensure we catch non-Firebase errors too
        toast({
          variant: "destructive",
          title: "Registration Failed",
          description:
            getErrorMessage(error) ||
            "There was a problem creating your account. Please try again.",
        });
      }
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <h1 className="font-headline text-3xl font-semibold leading-none tracking-tight">
            Create an Account
          </h1>
          <CardDescription>
            Join our community of students and landlords.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 mb-8">
            <Progress value={(currentStep / totalSteps) * 100} />
            <p className="text-center text-sm text-muted-foreground">
              Step {currentStep} of {totalSteps}: {steps[currentStep - 1].name}
            </p>
          </div>

          <FormProvider {...form}>
            {/* Prevent implicit submission on Enter by not having a submit button inside unless it's the last step */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                // Block implicit submission (e.g., Enter key) on the final step.
                // The final step should only be submitted via the "Create Account" button.
                if (currentStep === totalSteps) {
                  return;
                }
                form.handleSubmit(onSubmit)(e);
              }}
              className="space-y-8"
            >
              {/* Step 1: User Type */}
              <div className={cn(currentStep === 1 ? "block" : "hidden")}>
                <FormField
                  control={form.control}
                  name="userType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>I am a...</FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={(value) => {
                            field.onChange(value);
                            // Reset conditional fields when user type changes
                            form.reset({
                              ...form.getValues(),
                              userType: value as "student" | "landlord",
                              phone: "",
                              whatsappUrl: "",
                              twitterUrl: "",
                              country: "",
                              state: "",
                              school: "",
                            });
                          }}
                          value={field.value}
                          className="grid grid-cols-2 gap-4"
                        >
                          <FormItem>
                            <RadioGroupItem
                              value="student"
                              id="student"
                              className="peer sr-only"
                            />
                            <Label
                              htmlFor="student"
                              className="flex h-full cursor-pointer flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                            >
                              Student
                            </Label>
                          </FormItem>
                          <FormItem>
                            <RadioGroupItem
                              value="landlord"
                              id="landlord"
                              className="peer sr-only"
                            />
                            <Label
                              htmlFor="landlord"
                              className="flex h-full cursor-pointer flex-col items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                            >
                              Landlord
                            </Label>
                          </FormItem>
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Step 2: Account Details */}
              <div
                className={cn(
                  "space-y-6",
                  currentStep === 2 ? "block" : "hidden",
                )}
              >
                {userType === "student" ? (
                  <>
                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Full Name (Display Name)</FormLabel>
                          <FormControl>
                            <Input placeholder="John Doe" {...field} />
                          </FormControl>
                          <FormItem>
                            <FormMessage />
                          </FormItem>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="legalName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Legal Name (For Contracts)</FormLabel>
                          <FormControl>
                            <Input placeholder="Johnathan Doe" {...field} />
                          </FormControl>
                          <FormItem>
                            <FormMessage />
                          </FormItem>
                        </FormItem>
                      )}
                    />
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="firstName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Legal First Name</FormLabel>
                          <FormControl>
                            <Input placeholder="John" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="lastName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Legal Last Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Doe" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="name@example.com"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showPassword ? "text" : "password"}
                            {...field}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="absolute inset-y-0 right-0 h-full px-3"
                            onClick={() => setShowPassword(!showPassword)}
                          >
                            {showPassword ? <EyeOff /> : <Eye />}
                          </Button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Confirm Password</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showConfirmPassword ? "text" : "password"}
                            {...field}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="absolute inset-y-0 right-0 h-full px-3"
                            onClick={() =>
                              setShowConfirmPassword(!showConfirmPassword)
                            }
                          >
                            {showConfirmPassword ? <EyeOff /> : <Eye />}
                          </Button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Step 3: Conditional Fields */}
              <div
                className={cn(
                  "space-y-6",
                  currentStep === 3 ? "block" : "hidden",
                )}
              >
                {userType === "landlord" && (
                  <>
                    <p className="text-sm text-muted-foreground">
                      Tell us where you're based and how tenants can contact
                      you.
                    </p>
                    <FormField
                      control={form.control}
                      name="country"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Country</FormLabel>
                          <FormControl>
                            <Combobox
                              options={countries.map((c) => ({
                                label: c.name,
                                value: c.name,
                              }))}
                              value={field.value}
                              onChange={(value) => {
                                field.onChange(value);
                                form.setValue("state", "");
                              }}
                              placeholder="Select Country"
                              emptyText="No country found."
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="state"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>State/Province</FormLabel>
                          <FormControl>
                            <Combobox
                              options={states.map((s) => ({
                                label: s.name,
                                value: s.name,
                              }))}
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Select State"
                              emptyText="No state found."
                              disabled={!countryValue}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="phone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone number</FormLabel>
                          <FormControl>
                            <Input
                              type="tel"
                              inputMode="tel"
                              autoComplete="tel"
                              placeholder={PHONE_EXAMPLE}
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            Students see it once you accept their request, so you can arrange the move-in.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="whatsappUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>WhatsApp URL (Optional)</FormLabel>
                          <FormControl>
                            <Input
                              type="url"
                              placeholder="https://wa.me/2348031234567"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="twitterUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            X (Twitter) Profile URL (Optional)
                          </FormLabel>
                          <FormControl>
                            <Input
                              type="url"
                              placeholder="https://x.com/yourprofile"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </>
                )}
                {userType === "student" && (
                  <>
                    <p className="text-sm text-muted-foreground">
                      Help us find properties near your school.
                    </p>
                    <FormField
                      control={form.control}
                      name="country"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Country</FormLabel>
                          <FormControl>
                            <Combobox
                              options={countries.map((c) => ({
                                label: c.name,
                                value: c.name,
                              }))}
                              value={field.value}
                              onChange={(value) => {
                                field.onChange(value);
                                form.setValue("state", "");
                              }}
                              placeholder="Select Country"
                              emptyText="No country found."
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="grid grid-cols-1 gap-4">
                      <FormField
                        control={form.control}
                        name="state"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>State/Province</FormLabel>
                            <FormControl>
                              <Combobox
                                options={states.map((s) => ({
                                  label: s.name,
                                  value: s.name,
                                }))}
                                value={field.value}
                                onChange={field.onChange}
                                placeholder="Select State"
                                emptyText="No state found."
                                disabled={!countryValue}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="school"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>School</FormLabel>
                            <FormControl>
                              <SchoolCombobox
                                value={field.value}
                                onChange={field.onChange}
                                state={stateValue}
                                placeholder="Select School"
                                emptyText="No school found."
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Phone number</FormLabel>
                            <FormControl>
                              <Input
                                type="tel"
                                inputMode="tel"
                                autoComplete="tel"
                                placeholder={PHONE_EXAMPLE}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>
                              Landlords you send a rental request to see it, so they can call you about viewings.
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </>
                )}

                <FormField
                  control={form.control}
                  name="referralSource"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>How did you hear about Lodger?</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Choose one" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {REFERRAL_SOURCES.map((source) => (
                            <SelectItem key={source.value} value={source.value}>
                              {source.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {REFERRAL_DETAIL_PROMPT[watch("referralSource") as ReferralSource] && (
                  <FormField
                    control={form.control}
                    name="referralDetail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{REFERRAL_DETAIL_PROMPT[watch("referralSource") as ReferralSource]}</FormLabel>
                        <FormControl>
                          <Input maxLength={80} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>

              {/* Step 4: Profile Picture (Optional) */}
              <div
                className={cn(
                  "space-y-6",
                  currentStep === 4 ? "block" : "hidden",
                )}
              >
                <div className="text-center space-y-2">
                  <h3 className="text-lg font-semibold">
                    Add a Profile Picture
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Help others recognize you! You can skip this step and add it
                    later.
                  </p>
                </div>

                <div className="flex flex-col items-center space-y-4">
                  {profileImagePreview ? (
                    <div className="relative">
                      <div className="h-32 w-32 rounded-full overflow-hidden border-4 border-primary">
                        <img
                          src={profileImagePreview}
                          alt="Profile preview"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        className="absolute -top-2 -right-2 h-8 w-8 rounded-full"
                        onClick={removeProfileImage}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="h-32 w-32 rounded-full bg-muted flex items-center justify-center border-2 border-dashed border-muted-foreground/25">
                      <UserCircle className="h-16 w-16 text-muted-foreground/50" />
                    </div>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleProfileImageChange}
                  />

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full max-w-xs"
                  >
                    <UploadCloud className="mr-2 h-4 w-4" />
                    {profileImagePreview ? "Change Picture" : "Upload Picture"}
                  </Button>

                  <p className="text-xs text-muted-foreground text-center">
                    Accepted formats: JPG, PNG, WebP (Max 5MB)
                  </p>
                </div>
              </div>

              <div className="mt-12 flex flex-col sm:flex-row justify-between gap-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={prevStep}
                  className={cn(
                    currentStep === 1 && "invisible",
                    "w-full sm:w-auto",
                  )}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" /> Back
                </Button>

                {currentStep < totalSteps ? (
                  <Button
                    type="button"
                    onClick={nextStep}
                    className="w-full sm:w-auto"
                  >
                    Next <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={form.handleSubmit(onSubmit)}
                    disabled={form.formState.isSubmitting}
                    className="w-full sm:w-auto"
                  >
                    {form.formState.isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating Account...
                      </>
                    ) : (
                      "Create Account"
                    )}
                  </Button>
                )}
              </div>
            </form>
          </FormProvider>
        </CardContent>
        <CardFooter className="flex-col gap-4">
          <p className="text-center text-xs text-muted-foreground">
            By creating an account, you agree to our{" "}
            <Link href="/terms" className="underline hover:text-primary">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="underline hover:text-primary">
              Privacy Policy
            </Link>
            .
          </p>
          <p className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              href={withRedirect("/auth/login", redirect)}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
