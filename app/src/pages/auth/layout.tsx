import { Outlet } from "react-router-dom";
import { Landmark, Sparkles, Target, BarChart3 } from "lucide-react";
import { environments } from "@/config/environments";

const POINTS = [
  { icon: Target, title: "Opportunities that matter", text: "Monitor Greek public procurement — consultations, tenders, awards and contracts — matched to your projects." },
  { icon: BarChart3, title: "Market & price intelligence", text: "See who wins similar competitions and what comparable contracts were worth." },
  { icon: Sparkles, title: "Explainable AI analysis", text: "Requirements, bid/no-bid and proposal drafts — grounded in official records, always with the 'why'." },
];

export default function AuthLayout() {
  return (
    <div className="grid min-h-svh lg:grid-cols-[1fr_1.1fr]">
      <main className="flex flex-col justify-center px-4 py-10 sm:px-8">
        <div className="mx-auto w-full max-w-sm space-y-6">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Landmark className="size-4" />
            </span>
            <span className="text-[15px] font-semibold">{environments.APP_NAME}</span>
          </div>
          <Outlet />
          <p className="text-caption text-muted-foreground">This platform is an intelligence and workflow tool — not the official procurement system or a legal advisor.</p>
        </div>
      </main>
      <aside className="hidden border-l border-border bg-surface-soft lg:flex lg:flex-col lg:justify-center lg:px-14">
        <div className="max-w-md space-y-8">
          <h2 className="text-section-title">Procurement intelligence and opportunity management</h2>
          <ul className="space-y-6">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-card text-primary shadow-lift">
                  <Icon className="size-4" />
                </span>
                <div>
                  <p className="text-card-title">{title}</p>
                  <p className="text-[13px] text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
