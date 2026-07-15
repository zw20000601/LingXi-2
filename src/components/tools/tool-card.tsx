import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Tool } from "@/types";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";

const iconTone = [
  "bg-blue-50 text-accent",
  "bg-violet-50 text-violet-600",
  "bg-orange-50 text-orange-600",
  "bg-success/10 text-success",
  "bg-cyan-50 text-cyan-600",
];

export function ToolCard({ tool, featured = false, compact = false }: { tool: Tool; featured?: boolean; compact?: boolean }) {
  const Icon = tool.icon;
  const tone = iconTone[Math.abs(tool.id.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0)) % iconTone.length];
  const available = tool.status === "available";

  return (
    <article className={cn("panel flex h-full flex-col rounded-xl p-5 transition hover:-translate-y-0.5 hover:border-accent/50", compact ? "min-h-[166px] p-4" : "min-h-[232px]", featured && "md:col-span-2")}>
      <div className="flex items-start justify-between gap-3">
        <span className={cn("grid shrink-0 place-items-center rounded-xl", compact ? "h-10 w-10" : "h-12 w-12", tone)}>
          <Icon className={compact ? "h-5 w-5" : "h-6 w-6"} />
        </span>
        <StatusBadge status={available ? "可用" : "开发中"} />
      </div>
      <h3 className={cn("truncate font-semibold text-ink", compact ? "mt-3 text-sm leading-5" : "mt-4 text-base leading-6")}>{tool.name}</h3>
      <p className={cn("line-clamp-2 text-muted", compact ? "mt-1 text-xs leading-5" : "mt-2 text-sm leading-[22px]")}>{tool.description}</p>
      <div className={cn("mt-auto", compact ? "pt-3" : "pt-4")}>
        <p className={cn("font-medium text-subtle", compact ? "mb-2 text-[11px]" : "mb-3 text-xs")}>
          {tool.usage ? `使用次数 ${tool.usage.toLocaleString()} 次` : "能力预留"}
        </p>
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 gap-2 overflow-hidden">
            {tool.tags.map((tag) => (
              <span key={tag} className="truncate rounded-md bg-wash px-2 py-1 text-xs font-medium text-muted">{tag}</span>
            ))}
          </div>
          <Button asChild size="sm" variant={available ? "primary" : "secondary"}>
            <Link href={tool.href}>
              {available ? "使用" : "查看"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
