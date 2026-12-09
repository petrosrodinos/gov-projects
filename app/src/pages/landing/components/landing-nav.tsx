import type { FC } from "react";
import { Link } from "react-router-dom";
import { Landmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { environments } from "@/config/environments";
import { LandingNavLinks } from "@/config/constants/landing/landing.content";
import { Routes } from "@/routes/routes";

/** Sticky top bar with section anchors and the auth entry points. */
export const LandingNav: FC = () => (
  <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-md">
    <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5 sm:px-8">
      <Link to={Routes.root} className="flex items-center gap-2.5">
        <span className="flex size-8 items-center justify-center rounded-md bg-brand-navy text-white">
          <Landmark className="size-4" />
        </span>
        <span className="text-[15px] font-semibold tracking-tight text-foreground">{environments.APP_NAME}</span>
      </Link>
      <nav className="hidden flex-1 items-center gap-6 md:flex">
        {LandingNavLinks.map((l) => (
          <a key={l.href} href={l.href} className="text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground">
            {l.label}
          </a>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to={Routes.auth.sign_in}>Sign in</Link>
        </Button>
        <Button asChild size="sm">
          <Link to={Routes.auth.sign_up}>Get started</Link>
        </Button>
      </div>
    </div>
  </header>
);
