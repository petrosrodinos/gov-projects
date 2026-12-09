import type { FC } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LandingStats } from "@/config/constants/landing/landing.content";
import { Routes } from "@/routes/routes";
import { ProductPreview } from "./product-preview";

export const Hero: FC = () => (
  <section className="relative overflow-hidden">
    {/* Faint ledger grid behind the hero. */}
    <div
      aria-hidden
      className="absolute inset-0 -z-10 [background-image:linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black,transparent)]"
    />
    <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pt-16 pb-20 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
      <div className="animate-rise">
        <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 font-code text-[11px] tracking-wide text-muted-foreground">
          <span className="size-1.5 rounded-full bg-status-active" aria-hidden />
          ΚΗΜΔΗΣ · ΕΣΗΔΗΣ · Διαβουλεύσεις
        </p>
        <h1 className="font-display text-[44px] leading-[1.02] font-normal tracking-[-0.02em] text-foreground sm:text-[60px]">
          Every Greek public tender, <em className="text-primary">read for you.</em>
        </h1>
        <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-body">
          We watch the government's procurement portals around the clock, keep the tenders that fit your business, explain them in plain language, and help you decide whether to bid and at what price.
        </p>
        <div className="mt-9 flex flex-wrap items-center gap-3">
          <Button asChild size="lg" className="h-11 px-6 text-[15px]">
            <Link to={Routes.auth.sign_up}>
              Start monitoring
              <ArrowRight />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="h-11 px-6 text-[15px]">
            <a href="#story">See a tender's journey</a>
          </Button>
        </div>

        <dl className="mt-14 grid grid-cols-2 gap-x-8 gap-y-6 border-t border-border pt-8 sm:grid-cols-4">
          {LandingStats.map((s) => (
            <div key={s.label}>
              <dt className="sr-only">{s.label}</dt>
              <dd className="font-display text-[32px] leading-none text-foreground tabular">{s.value}</dd>
              <dd className="mt-2 text-caption text-muted-foreground">{s.label}</dd>
            </div>
          ))}
        </dl>
      </div>

      <ProductPreview />
    </div>
  </section>
);
