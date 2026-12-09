import type { FC } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Landmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { environments } from "@/config/environments";
import { Routes } from "@/routes/routes";
import { Meander } from "./meander";

/** Final call to action plus the footer with the "not an official system" disclaimer. */
export const ClosingCta: FC = () => (
  <>
    <section className="relative overflow-hidden bg-brand-deep text-white">
      <div aria-hidden className="absolute -top-40 left-1/2 h-80 w-[48rem] -translate-x-1/2 rounded-full bg-brand-navy blur-3xl" />
      <div className="relative mx-auto max-w-4xl px-5 py-28 text-center sm:px-8">
        <h2 className="font-display text-[40px] leading-[1.05] tracking-[-0.02em] sm:text-[56px]">
          The next tender that fits you <em className="text-brand-mist">is already on its way.</em>
        </h2>
        <p className="mx-auto mt-6 max-w-xl text-[16px] leading-relaxed text-white/70">
          Tell us what you sell. During sign-up the AI reads your company description and suggests your first project, so the first matches can arrive the same day.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg" className="h-11 bg-white px-6 text-[15px] text-brand-deep hover:bg-white/90">
            <Link to={Routes.auth.sign_up}>
              Create your account
              <ArrowRight />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="lg" className="h-11 px-6 text-[15px] text-white hover:bg-white/10 hover:text-white">
            <Link to={Routes.auth.sign_in}>I already have an account</Link>
          </Button>
        </div>
      </div>
      <Meander className="text-brand-mist/25" />
    </section>

    <footer className="bg-brand-deep text-white/60">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-caption sm:flex-row sm:items-center sm:px-8">
        <span className="flex items-center gap-2 text-white/80">
          <Landmark className="size-4" aria-hidden />
          {environments.APP_NAME}
        </span>
        <p className="sm:ml-auto sm:max-w-md sm:text-right">
          An intelligence and workflow tool, not the official procurement system or a legal advisor. Offers are still submitted on the government portals.
        </p>
      </div>
    </footer>
  </>
);
