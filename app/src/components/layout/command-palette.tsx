import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, FileText, FolderKanban, Gavel, Hash, Landmark, MessagesSquare, Sparkles, Target, Truck } from "lucide-react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useGlobalSearch } from "@/features/search/hooks/use-search";
import { useUiStore } from "@/stores/ui";
import { Routes } from "@/routes/routes";
import { StatusBadge } from "@/components/ui/status-badge";

/** ⌘K global search across all entity types (spec §31). */
export function CommandPalette() {
  const { commandOpen, setCommandOpen, openAssistant } = useUiStore();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const navigate = useNavigate();
  const { data, isFetching } = useGlobalSearch(debounced);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 250);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen(!useUiStore.getState().commandOpen);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setCommandOpen]);

  const go = (path: string) => {
    setCommandOpen(false);
    setQuery("");
    navigate(path);
  };

  const r = data?.results ?? {};
  return (
    <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
      <CommandInput placeholder="Search opportunities, authorities, suppliers, CPV, projects…" value={query} onValueChange={setQuery} />
      <CommandList className="max-h-[60vh]">
        <CommandEmpty>{debounced.length < 2 ? "Type at least 2 characters." : isFetching ? "Searching…" : "No results."}</CommandEmpty>
        {query.trim().length >= 3 && (
          <CommandGroup heading="AI">
            <CommandItem
              value={`ai ${query}`}
              onSelect={() => {
                setCommandOpen(false);
                navigate(`${Routes.assistant}?q=${encodeURIComponent(query)}`);
              }}
            >
              <Sparkles className="text-ai" /> Ask the AI assistant: “{query}”
            </CommandItem>
            <CommandItem value={`assistant panel ${query}`} onSelect={() => { setCommandOpen(false); openAssistant(); }}>
              <Sparkles className="text-ai" /> Open assistant panel
            </CommandItem>
          </CommandGroup>
        )}
        {!!r.opportunities?.length && (
          <CommandGroup heading="Opportunities">
            {r.opportunities.map((o) => (
              <CommandItem key={o.id} value={`opp ${o.id} ${o.title}`} onSelect={() => go(Routes.opportunities.detail(o.id))}>
                <Target />
                <span className="flex-1 truncate">{o.title}</span>
                <StatusBadge status={o.status} />
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {!!r.consultations?.length && (
          <CommandGroup heading="Consultations">
            {r.consultations.map((c) => (
              <CommandItem key={c.id} value={`cons ${c.id} ${c.title}`} onSelect={() => go(Routes.consultations.detail(c.id))}>
                <MessagesSquare />
                <span className="truncate">{c.title}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {!!r.contracts?.length && (
          <CommandGroup heading="Contracts">
            {r.contracts.map((c) => (
              <CommandItem key={c.id} value={`contract ${c.id} ${c.title}`} onSelect={() => go(Routes.competitions.contract(c.id))}>
                <Gavel />
                <span className="truncate">{c.title}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {!!r.awards?.length && (
          <CommandGroup heading="Awards">
            {r.awards.map((a) => (
              <CommandItem key={a.id} value={`award ${a.id} ${a.title}`} onSelect={() => go(Routes.competitions.award(a.id))}>
                <Gavel />
                <span className="truncate">{a.title}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {!!r.authorities?.length && (
          <CommandGroup heading="Authorities">
            {r.authorities.map((a) => (
              <CommandItem key={a.id} value={`auth ${a.id} ${a.name}`} onSelect={() => go(Routes.authorities.detail(a.id))}>
                <Landmark />
                <span className="truncate">{a.name}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {!!r.suppliers?.length && (
          <CommandGroup heading="Suppliers">
            {r.suppliers.map((s) => (
              <CommandItem key={s.id} value={`sup ${s.id} ${s.name}`} onSelect={() => go(Routes.suppliers.detail(s.id))}>
                <Truck />
                <span className="truncate">{s.name}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {!!r.cpvs?.length && (
          <CommandGroup heading="CPV codes">
            {r.cpvs.map((c) => (
              <CommandItem key={c.code} value={`cpv ${c.code} ${c.description_el}`} onSelect={() => go(`${Routes.opportunities.root}?cpv=${encodeURIComponent(c.code)}`)}>
                <Hash />
                <span className="font-code">{c.code}</span>
                <span className="truncate text-muted-foreground">{c.description_en ?? c.description_el}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {!!r.documents?.length && (
          <CommandGroup heading="Documents">
            {r.documents.map((d) => (
              <CommandItem
                key={d.id}
                value={`doc ${d.id} ${d.name}`}
                onSelect={() => go(d.opportunity_id ? Routes.opportunities.detail(d.opportunity_id) : d.consultation_id ? Routes.consultations.detail(d.consultation_id) : Routes.opportunities.root)}
              >
                <FileText />
                <span className="truncate">{d.name}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {!!r.projects?.length && (
          <CommandGroup heading="Projects">
            {r.projects.map((p) => (
              <CommandItem key={p.id} value={`proj ${p.id} ${p.name}`} onSelect={() => go(Routes.projects.detail(p.id))}>
                <FolderKanban />
                <span className="truncate">{p.name}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {!query && (
          <CommandGroup heading="Go to">
            <CommandItem onSelect={() => go(Routes.opportunities.root)}>
              <Target /> Opportunities
            </CommandItem>
            <CommandItem onSelect={() => go(Routes.projects.new)}>
              <FolderKanban /> New project
            </CommandItem>
            <CommandItem onSelect={() => go(Routes.organization.root)}>
              <Building2 /> Organization profile
            </CommandItem>
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
