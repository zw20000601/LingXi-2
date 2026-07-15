import type { ReactNode } from "react";

export function PageShell({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <main className={`mx-auto min-h-[calc(100dvh-72px)] max-w-[1360px] px-4 py-8 lg:px-8 ${className}`}>
      {children}
    </main>
  );
}

export function FeatureMetric({ label, value, tone = "blue" }: { label: string; value: string; tone?: "blue" | "orange" | "green" | "violet" | "red" }) {
  const tones = {
    blue: "bg-accent-soft text-accent",
    orange: "bg-orange-50 text-orange-600",
    green: "bg-success/10 text-success",
    violet: "bg-violet-50 text-violet-600",
    red: "bg-failure/10 text-failure",
  };

  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm font-medium text-muted">{label}</span>
      <span className={`rounded-full px-3 py-1 text-lg font-black ${tones[tone]}`}>{value}</span>
    </div>
  );
}

export function MiniPanel({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="panel rounded-xl p-5">
      <p className="font-bold text-ink">{title}</p>
      {text ? <p className="mt-2 text-sm leading-6 text-muted">{text}</p> : null}
      {children}
    </div>
  );
}
