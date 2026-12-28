import type { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { siteConfig } from "@/config/site";

/** Shared layout for the privacy policy, terms and cookie policy. */
export function LegalPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle className="font-headline text-4xl">{title}</CardTitle>
          <p className="text-sm text-muted-foreground">Last updated: {siteConfig.legal.lastUpdated}</p>
        </CardHeader>
        <CardContent className="prose prose-lg max-w-none space-y-4 prose-h2:mt-10 prose-h2:text-2xl prose-li:my-1">
          <div className="text-muted-foreground">{intro}</div>
          {children}
        </CardContent>
      </Card>
    </div>
  );
}

export function MailLink({ email = siteConfig.legal.privacyEmail }: { email?: string }) {
  return <a href={`mailto:${email}`}>{email}</a>;
}
