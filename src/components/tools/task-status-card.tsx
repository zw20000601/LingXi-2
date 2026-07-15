import { StatusBadge } from "@/components/shared/status-badge";
import type { Task } from "@/types";

const progress = {
  pending: { width: "28%", color: "bg-amber-500" },
  processing: { width: "68%", color: "bg-accent" },
  success: { width: "100%", color: "bg-success" },
  failed: { width: "8%", color: "bg-failure" },
};

export function TaskStatusCard({ task }: { task: Task }) {
  const current = progress[task.status];

  return (
    <div className="grid min-h-[76px] gap-3 border-b border-line py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold leading-5 text-ink">{task.name}</p>
        <p className="mt-1 text-xs text-subtle">{task.type} · {task.time}</p>
        <div className="mt-2 flex items-center gap-2">
          <div className="task-progress w-full max-w-[180px]">
            <span className={current.color} style={{ width: current.width }} />
          </div>
          <span className="text-xs font-medium text-subtle">{current.width}</span>
        </div>
      </div>
      <StatusBadge status={task.status} />
    </div>
  );
}
