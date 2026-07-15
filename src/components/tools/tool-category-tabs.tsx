"use client";

import { useState } from "react";
import { toolCategories } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export function ToolCategoryTabs({ onChange }: { onChange?: (category: string) => void }) {
  const [active, setActive] = useState("全部");
  return (
    <div className="flex flex-wrap gap-3">
      {toolCategories.map((category) => (
        <button
          key={category}
          onClick={() => {
            setActive(category);
            onChange?.(category);
          }}
          className={cn(
            "focus-ring h-10 rounded-lg border px-5 text-sm font-semibold transition active:translate-y-px",
            active === category ? "border-accent bg-accent text-white shadow-[0_10px_24px_rgba(22,119,255,0.20)]" : "border-line bg-white text-muted hover:border-accent hover:text-accent",
          )}
        >
          {category}
        </button>
      ))}
    </div>
  );
}
