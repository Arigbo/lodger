"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Upload, User as UserIcon } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useUser,
  useFirestore,
  useMemoFirebase,
  saveOwnProfile,
  errorEmitter,
  FirestorePermissionError,
  useFirebaseApp,
} from "@/firebase";
import { doc, setDoc } from "firebase/firestore";
import { useRef, useEffect, useState } from "react";
import Loading from "@/app/loading";
import { useToast } from "@/hooks/use-toast";
import { useDeleteAccount } from "@/hooks/use-delete-account";
import { countries } from "@/data/countries";
import { getStorage } from "firebase/storage";
import { uploadProfileImage } from "@/firebase/storage";
import { SchoolCombobox } from "@/components/shared/school-combobox";
import { Combobox } from "@/components/ui/combobox";
import { getCurrencyByCountry } from "@/lib/currencies";
import { getErrorMessage, getErrorCode } from "@/lib/errors";

const profileFormSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters."),
  email: z.string().email("Please enter a valid email address."),
  phone: z.string().min(10, "Valid phone number is required."),
  country: z.string().optional(),
  state: z.string().optional(),
  school: z.string().optional(),
  currency: z.string().optional(),
});

const passwordFormSchema = z
  .object({
    currentPassword: z
      .string()
      .min(8, "Password must be at least 8 characters."),
    newPassword: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z
      .string()
      .min(8, "Password must be at least 8 characters."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords don't match",
    path: ["confirmPassword"],
  });

type ProfileFormValues = z.infer<typeof profileFormSchema>;
type PasswordFormValues = z.infer<typeof passwordFormSchema>;

export default function AccountPage() {
  // The profile from useUser() includes the private details (email, phone).
  const { user, profile: userProfile, isUserLoading } = useUser();
  const { deleteAccount, isDeleting } = useDeleteAccount();
  const firestore = useFirestore();
  const { toast } = useToast();
  const firebaseApp = useFirebaseApp();
  const [isUploading, setIsUploading] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const userDocRef = useMemoFirebase(
    () => (user ? doc(firestore, "users", user.uid) : null),
    [user, firestore],
  );

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      country: "",
      state: "",
      school: "",
      currency: "",
    },
  });

  useEffect(() => {
    if (userProfile) {
      profileForm.reset({
        name: userProfile.name || "",
        email: userProfile.email || "",
        phone: userProfile.phone || "",
        country: userProfile.country || "",
        state: userProfile.state || "",
        school: userProfile.school || "",
        currency: userProfile.currency || "USD",
      });
    }
  }, [userProfile, profileForm]);

  const passwordForm = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordFormSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (file.size > 5 * 1024 * 1024) {
      toast({
        variant: "destructive",
        title: "Image too large",
        description: "Please upload an image smaller than 5MB.",
      });
      return;
    }

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast({
        variant: "destructive",
        title: "Invalid file type",
        description: "Please upload a valid image file (JPG, PNG, WebP, etc.).",
      });
      return;
    }

    setIsUploading(true);
    try {
      const storage = getStorage(firebaseApp);
      const downloadURL = await uploadProfileImage(storage, user.uid, file);

      if (userDocRef) {
        await setDoc(
          userDocRef,
          { profileImageUrl: downloadURL },
          { merge: true },
        );
        setPreviewImage(downloadURL); // Optimistic update
        toast({
          title: "Profile Picture Updated",
          description: "Your profile picture has been updated.",
        });
      }
    } catch (error) {
      console.error("Error uploading image: ", error);
      const errorMsg =
        getErrorMessage(error) ||
        "Could not upload image. Please check that the file is a valid image and try again.";
      toast({
        variant: "destructive",
        title: "Upload Failed",
        description: errorMsg,
      });
      setPreviewImage(null);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function onProfileSubmit(values: ProfileFormValues) {
    if (!user || !userDocRef) return;

    const dataToUpdate = {
      name: values.name,
      phone: values.phone,
      country: values.country,
      state: values.state,
      school: values.school,
      currency: values.currency || "USD",
    };

    // Phone goes to the private details, the rest to the public profile.
    saveOwnProfile(firestore, user.uid, dataToUpdate)
      .then(() => {
        toast({
          title: "Profile Updated",
          description: "Your profile has been successfully updated.",
        });
      })
      .catch((error: unknown) => {
        console.error("Profile update error:", error);

        // Check if it's a permission error (usually has a code or specific structure)
        // For now, we'll emit the permission error for the global handler,
        // but also show a toast if it's likely a data/validation error.

        if (getErrorCode(error) === "permission-denied") {
          const permissionError = new FirestorePermissionError({
            path: userDocRef.path,
            operation: "update",
            requestResourceData: dataToUpdate,
          });
          errorEmitter.emit("permission-error", permissionError);
        } else {
          toast({
            variant: "destructive",
            title: "Update Failed",
            description: "Could not update profile. Please try again.",
          });
        }
      });
  }

  async function onPasswordSubmit(values: PasswordFormValues) {
    if (!user) return;

    try {
      const {
        EmailAuthProvider,
        reauthenticateWithCredential,
        updatePassword,
      } = await import("firebase/auth");
      const credential = EmailAuthProvider.credential(
        user.email!,
        values.currentPassword,
      );

      // 1. Re-authenticate
      await reauthenticateWithCredential(user, credential);

      // 2. Update password
      await updatePassword(user, values.newPassword);

      toast({
        title: "Password Updated",
        description: "Your password has been changed successfully.",
      });
      passwordForm.reset();
    } catch (error) {
      console.error("Password update error:", error);
      let message =
        "Failed to update password. Please check your current password.";
      if (getErrorCode(error) === "auth/wrong-password") {
        message = "Incorrect current password.";
      } else if (getErrorCode(error) === "auth/weak-password") {
        message = "New password is too weak.";
      }
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: message,
      });
    }
  }

  if (isUserLoading) {
    return <Loading />;
  }

  if (!user || !userProfile) {
    return <div>Please log in to view your account.</div>;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-700">
      {/* Header Section */}
      <div className="relative overflow-hidden rounded-3xl bg-muted/30 p-6 md:p-14 border border-white/40 shadow-sm">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent" />
        <div className="relative z-10 flex flex-col md:flex-row items-center gap-6">
          <div className="relative group">
            <Avatar className="h-32 w-32 md:h-40 md:w-40 border-8 border-white shadow-sm transition-transform duration-500 group-hover:scale-105">
              <AvatarImage
                src={previewImage || userProfile.profileImageUrl}
                className="object-cover"
              />
              <AvatarFallback className="bg-muted text-4xl">
                <UserIcon className="h-16 w-16 text-muted-foreground/40" />
              </AvatarFallback>
            </Avatar>
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="absolute bottom-2 right-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-white shadow-sm hover:scale-110 active:scale-95 transition-all"
            >
              <Upload className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-4 text-center md:text-left">
            <h1 className="font-headline text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              Account settings
            </h1>
            <p className="max-w-md text-lg font-medium text-muted-foreground/80 leading-relaxed">
              Personalize your profile and manage your account settings.
            </p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="profile" className="w-full space-y-10">
        <TabsList className="h-16 w-full max-w-md grid grid-cols-2 p-1 bg-muted/30 rounded-3xl border border-white/40 shadow-inner">
          <TabsTrigger
            value="profile"
            className="rounded-2xl font-bold text-sm uppercase tracking-wider data-[state=active]:bg-card data-[state=active]:shadow-lg transition-all"
          >
            Profile
          </TabsTrigger>
          <TabsTrigger
            value="settings"
            className="rounded-2xl font-bold text-sm uppercase tracking-wider data-[state=active]:bg-card data-[state=active]:shadow-lg transition-all"
          >
            Security
          </TabsTrigger>
        </TabsList>

        <TabsContent
          value="profile"
          className="space-y-10 outline-none animate-in fade-in slide-in-from-bottom-4 duration-500"
        >
          <Card className="border-none bg-card shadow-sm rounded-3xl overflow-hidden">
            <CardHeader className="p-6 border-b border-muted/20">
              <CardTitle className="text-2xl font-bold">
                Profile Info
              </CardTitle>
              <CardDescription className="text-lg font-medium text-muted-foreground/60">
                Landlords use this to verify who you are.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <Form {...profileForm}>
                <form
                  onSubmit={profileForm.handleSubmit(onProfileSubmit)}
                  className="space-y-10"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-8">
                    <FormField
                      control={profileForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem className="space-y-3">
                          <FormLabel className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                            Full Name
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Enter your full name"
                              className="h-14 rounded-2xl border bg-muted/10 focus:bg-card focus:ring-4 focus:ring-primary/10 font-bold"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={profileForm.control}
                      name="phone"
                      render={({ field }) => (
                        <FormItem className="space-y-3">
                          <FormLabel className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                            Phone Number
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="(555) 000-0000"
                              className="h-14 rounded-2xl border bg-muted/10 focus:bg-card focus:ring-4 focus:ring-primary/10 font-bold"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={profileForm.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem className="space-y-3">
                          <FormLabel className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                            Email Address
                          </FormLabel>
                          <FormControl>
                            <Input
                              className="h-14 rounded-2xl border bg-muted/10 opacity-60 font-bold"
                              {...field}
                              disabled
                            />
                          </FormControl>
                          <FormDescription className="text-muted-foreground/60">
                            Your confirmed email.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={profileForm.control}
                      name="school"
                      render={({ field }) => (
                        <FormItem className="space-y-3">
                          <FormLabel className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                            Institution
                          </FormLabel>
                          <FormControl>
                            <SchoolCombobox
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Select your university"
                              emptyText="Searching institutions..."
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-8">
                    <FormField
                      control={profileForm.control}
                      name="country"
                      render={({ field }) => (
                        <FormItem className="flex flex-col space-y-3">
                          <FormLabel className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                            Country
                          </FormLabel>
                          <Combobox
                            options={countries.map((c) => ({
                              label: c.name,
                              value: c.name,
                            }))}
                            value={field.value}
                            onChange={(val) => {
                              field.onChange(val);
                              const suggestedCurrency =
                                getCurrencyByCountry(val);
                              if (suggestedCurrency) {
                                profileForm.setValue(
                                  "currency",
                                  suggestedCurrency,
                                );
                              }
                              profileForm.setValue("state", "");
                            }}
                            placeholder="Select country"
                          />
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={profileForm.control}
                      name="state"
                      render={({ field }) => (
                        <FormItem className="flex flex-col space-y-3">
                          <FormLabel className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                            State/Province
                          </FormLabel>
                          <Combobox
                            options={
                              countries
                                .find(
                                  (c) =>
                                    c.name === profileForm.watch("country"),
                                )
                                ?.states.map((s) => ({
                                  label: s.name,
                                  value: s.name,
                                })) || []
                            }
                            value={field.value}
                            onChange={field.onChange}
                            placeholder="Select state"
                            disabled={!profileForm.watch("country")}
                          />
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={profileForm.control}
                      name="currency"
                      render={({ field }) => (
                        <FormItem className="space-y-3">
                          <FormLabel className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                            Currency Preference
                          </FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            value={field.value || "USD"}
                          >
                            <FormControl>
                              <SelectTrigger className="h-14 rounded-2xl border bg-muted/10 font-bold">
                                <SelectValue placeholder="USD" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="rounded-2xl border-none shadow-sm p-2">
                              <SelectItem
                                value="USD"
                                className="rounded-xl py-3 font-bold"
                              >
                                USD - US Dollar
                              </SelectItem>
                              <SelectItem
                                value="NGN"
                                className="rounded-xl py-3 font-bold"
                              >
                                NGN - Nigerian Naira
                              </SelectItem>
                              <SelectItem
                                value="GHS"
                                className="rounded-xl py-3 font-bold"
                              >
                                GHS - Ghanaian Cedi
                              </SelectItem>
                              <SelectItem
                                value="KES"
                                className="rounded-xl py-3 font-bold"
                              >
                                KES - Kenyan Shilling
                              </SelectItem>
                              <SelectItem
                                value="GBP"
                                className="rounded-xl py-3 font-bold"
                              >
                                GBP - British Pound
                              </SelectItem>
                              <SelectItem
                                value="EUR"
                                className="rounded-xl py-3 font-bold"
                              >
                                EUR - Euro
                              </SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="pt-8 border-t border-muted/10">
                    <Button
                      type="submit"
                      size="lg"
                      className="h-11 px-6 rounded-2xl font-bold text-lg shadow-sm hover:-translate-y-1 transition-all"
                    >
                      Save Changes
                    </Button>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent
          value="settings"
          className="space-y-10 outline-none animate-in fade-in slide-in-from-bottom-4 duration-500"
        >
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-10">
              <Card className="border-none bg-card shadow-sm rounded-3xl">
                <CardHeader className="p-6">
                  <CardTitle className="text-2xl font-bold">
                    Security
                  </CardTitle>
                  <CardDescription className="text-lg font-medium text-muted-foreground/60">
                    Update your password here.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6 pt-0">
                  <Form {...passwordForm}>
                    <form
                      onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}
                      className="space-y-8"
                    >
                      <FormField
                        control={passwordForm.control}
                        name="currentPassword"
                        render={({ field }) => (
                          <FormItem className="space-y-3">
                            <FormLabel className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                              Current Password
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="password"
                                placeholder="••••••••"
                                className="h-14 rounded-2xl border bg-muted/10 font-bold"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <FormField
                          control={passwordForm.control}
                          name="newPassword"
                          render={({ field }) => (
                            <FormItem className="space-y-3">
                              <FormLabel className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                                New Password
                              </FormLabel>
                              <FormControl>
                                <Input
                                  type="password"
                                  placeholder="••••••••"
                                  className="h-14 rounded-2xl border bg-muted/10 font-bold"
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={passwordForm.control}
                          name="confirmPassword"
                          render={({ field }) => (
                            <FormItem className="space-y-3">
                              <FormLabel className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                                Confirm New Password
                              </FormLabel>
                              <FormControl>
                                <Input
                                  type="password"
                                  placeholder="••••••••"
                                  className="h-14 rounded-2xl border bg-muted/10 font-bold"
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      <Button
                        type="submit"
                        className="h-11 rounded-2xl px-6 font-bold border"
                      >
                        Update Password
                      </Button>
                    </form>
                  </Form>
                </CardContent>
              </Card>

              <Card className="border-none bg-card shadow-sm rounded-3xl">
                <CardHeader className="p-6">
                  <CardTitle className="text-2xl font-bold">
                    Notifications
                  </CardTitle>
                  <CardDescription className="text-lg font-medium text-muted-foreground/60">
                    Control how we contact you.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6 pt-0 space-y-6">
                  <div className="flex items-center justify-between p-6 rounded-2xl bg-muted/10 border">
                    <div className="space-y-1">
                      <h4 className="font-bold text-lg">Alerts</h4>
                      <p className="text-sm font-medium text-muted-foreground/60">
                        Stay updated on your requests and messages.
                      </p>
                    </div>
                    <Switch
                      defaultChecked
                      className="data-[state=checked]:bg-primary"
                    />
                  </div>
                  <div className="flex items-center justify-between p-6 rounded-2xl bg-muted/10 border">
                    <div className="space-y-1">
                      <h4 className="font-bold text-lg">Emails</h4>
                      <p className="text-sm font-medium text-muted-foreground/60">
                        Get news about new features.
                      </p>
                    </div>
                    <Switch className="data-[state=checked]:bg-primary" />
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-10">
              <Card className="border border-primary/20 bg-primary/5 rounded-3xl overflow-hidden">
                <CardContent className="p-6 text-center space-y-6">
                  <div className="h-16 w-16 mx-auto bg-card rounded-3xl shadow-sm flex items-center justify-center">
                    <UserIcon className="h-8 w-8 text-primary" />
                  </div>
                  <div className="space-y-2">
                    <h4 className="font-bold text-xl">Privacy Control</h4>
                    <p className="text-sm font-medium text-muted-foreground/80 leading-relaxed">
                      Your data is safe and secure. Check our privacy policy to
                      see how we protect you.
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card className="border border-destructive/20 bg-destructive/5 rounded-3xl overflow-hidden">
                <CardHeader className="p-6 pb-4">
                  <CardTitle className="text-destructive font-bold">
                    Danger Zone
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6 pt-0 space-y-6">
                  <p className="text-sm font-medium text-muted-foreground/80 leading-relaxed">
                    Once you delete your account, you can't get it back.
                  </p>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="destructive"
                        className="w-full h-14 rounded-2xl font-bold shadow-lg"
                      >
                        Delete Account
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="rounded-3xl p-6 border-none shadow-sm">
                      <AlertDialogHeader className="space-y-4">
                        <AlertDialogTitle className="text-3xl font-bold">
                          Are you sure?
                        </AlertDialogTitle>
                        <AlertDialogDescription className="text-lg font-medium leading-relaxed">
                          This permanently deletes your profile, rental
                          requests and notifications. Records of past leases
                          and payments are kept, as our privacy policy explains.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter className="pt-8 gap-4">
                        <AlertDialogCancel className="h-14 rounded-2xl font-bold border">
                          I changed my mind
                        </AlertDialogCancel>
                        <AlertDialogAction
                          onClick={deleteAccount}
                          disabled={isDeleting}
                          className="h-14 rounded-2xl font-bold bg-destructive hover:bg-destructive/90 text-white"
                        >
                          Yes, delete account
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageUpload}
      />
    </div>
  );
}
