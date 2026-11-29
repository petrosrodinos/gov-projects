import { startTransition, type FC } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface RouteTabItem {
  to: string;
  label: string;
}

/**
 * Tab bar where each tab is a route (same look as `Tabs` everywhere else in the app).
 * The active tab is the longest `to` that equals the current path or is a parent of it.
 */
export const RouteTabs: FC<{
  items: readonly RouteTabItem[];
  ariaLabel: string;
}> = ({ items, ariaLabel }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const active = items.filter((i) => pathname === i.to || pathname.startsWith(`${i.to}/`)).sort((a, b) => b.to.length - a.to.length)[0]?.to ?? items[0]?.to;

  return (
    <Tabs value={active} onValueChange={(to) => startTransition(() => navigate(to))}>
      <div className="scrollbar-none -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <TabsList className="w-max" aria-label={ariaLabel}>
          {items.map((i) => (
            <TabsTrigger key={i.to} value={i.to}>
              {i.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
    </Tabs>
  );
};
