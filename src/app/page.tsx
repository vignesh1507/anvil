import { getSession } from "@/lib/auth/session";
import { SiteNav } from "@/components/landing/site-nav";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Features } from "@/components/landing/features";
import { Pricing } from "@/components/landing/pricing";
import { CallToAction } from "@/components/landing/cta";
import { SiteFooter } from "@/components/landing/site-footer";

export default async function LandingPage() {
  const session = await getSession();
  const signedIn = Boolean(session);

  return (
    <>
      <SiteNav signedIn={signedIn} />
      <main className="flex-1">
        <Hero signedIn={signedIn} />
        <HowItWorks />
        <Features />
        <Pricing />
        <CallToAction signedIn={signedIn} />
      </main>
      <SiteFooter />
    </>
  );
}
