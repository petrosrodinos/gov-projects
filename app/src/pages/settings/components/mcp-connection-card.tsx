import { useState, type FC } from "react";
import { Bot, Check, Copy, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import { useMcpInfo, useRevokeMcpTokens } from "@/features/mcp/hooks/use-mcp";
import { toast } from "@/hooks/use-toast";

const CopyField: FC<{ label: string; value: string; multiline?: boolean }> = ({ label, value, multiline }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast({ title: `${label} copied`, duration: 1500 });
    } catch {
      toast({ title: "Could not copy", description: "Select the text and copy it manually.", variant: "error" });
    }
  };
  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-start gap-2">
        {multiline ? (
          <code className="block min-w-0 flex-1 rounded-md border border-border bg-muted px-3 py-2 font-mono text-xs break-all">{value}</code>
        ) : (
          <div className="min-w-0 flex-1">
            <Input value={value} readOnly className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
          </div>
        )}
        <Button type="button" variant="outline" size="icon" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>
          {copied ? <Check /> : <Copy />}
        </Button>
      </div>
    </div>
  );
};

/** How to connect an MCP client (Claude, …); authorization happens with OAuth in the browser. */
export const McpConnectionCard: FC = () => {
  const { data: info, isPending } = useMcpInfo();
  const revoke = useRevokeMcpTokens();
  const [revokeOpen, setRevokeOpen] = useState(false);

  if (isPending) return <Skeleton className="h-28 w-full" />;

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-md border border-border px-4 py-3">
        <Bot className="mt-0.5 size-4 text-muted-foreground" aria-hidden />
        <p className="text-[13px] text-muted-foreground">
          {info ? `${info.tool_count} tools` : "Tools"} for searching opportunities, managing projects, tasks and proposals, and running AI analyses. Add the server URL to your assistant; it opens this app so you can sign in and
          approve access. Signing in and password changes are never exposed to assistants.
        </p>
      </div>

      {info && (
        <>
          <CopyField label="MCP server URL" value={info.mcp_url} />
          <CopyField label="Claude Code command" value={`claude mcp add --transport http procurement ${info.mcp_url}`} multiline />
        </>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border px-4 py-3">
        <p className="text-[13px] text-muted-foreground">Remove access from every assistant you have approved.</p>
        <Button type="button" variant="outline" onClick={() => setRevokeOpen(true)}>
          <Unplug /> Disconnect all
        </Button>
      </div>

      <ConfirmationDialog
        isOpen={revokeOpen}
        onClose={() => setRevokeOpen(false)}
        onConfirm={() => revoke.mutate(undefined, { onSettled: () => setRevokeOpen(false) })}
        title="Disconnect all AI assistants?"
        description="Every assistant you approved loses access immediately and must be authorized again."
        confirmText="Disconnect"
        variant="destructive"
        isLoading={revoke.isPending}
      />
    </div>
  );
};
