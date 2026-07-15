import { Inbox } from "lucide-react";

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="soft-panel flex min-h-48 flex-col items-center justify-center rounded-xl p-8 text-center">
      <Inbox className="h-8 w-8 text-subtle" />
      <p className="mt-4 font-bold text-ink">{title}</p>
      <p className="mt-2 max-w-sm text-sm leading-6 text-muted">{description}</p>
    </div>
  );
}
