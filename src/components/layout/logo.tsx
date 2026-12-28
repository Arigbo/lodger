import { cn } from "@/lib/utils";

/** The Lodger mark (vector trace of public/favicon.ico), inlined so it renders instantly and stays crisp. */
export const LOGO_PATH = "M0.6 0H20.4a0.6 0.6 0 0 1 0.6 0.6V30.4a0.6 0.6 0 0 1-0.6 0.6H0.6a0.6 0.6 0 0 1-0.6-0.6V0.6a0.6 0.6 0 0 1 0.6-0.6ZM4 5H17V8L10 17L4 12.5ZM16 14H17V20L16 22H15L14 20V17ZM4 17.5L16.5 26H4Z";
export const LOGO_COLOR = "#ABB237";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 21 31" aria-hidden className={cn("h-7 w-auto shrink-0", className)}>
      <path fill={LOGO_COLOR} fillRule="evenodd" d={LOGO_PATH} />
    </svg>
  );
}

export default function Logo({ className, showText = true }: { className?: string; showText?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <LogoMark />
      {showText && <span className="font-headline text-xl font-bold tracking-tight text-foreground">Lodger</span>}
    </span>
  );
}
