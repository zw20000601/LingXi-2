import { Flame } from "lucide-react";
import { popularTools } from "@/lib/mock-data";
import { ToolCard } from "@/components/tools/tool-card";

export function ToolHighlights() {
  return (
    <section className="min-w-0">
      <div className="mb-4 flex items-center gap-2">
        <Flame className="h-5 w-5 text-red-500" />
        <h2 className="section-title">热门工具</h2>
      </div>
      <div className="grid items-stretch gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
        {popularTools.map((tool) => (
          <ToolCard key={tool.id} tool={tool} compact />
        ))}
      </div>
    </section>
  );
}
