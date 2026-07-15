"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";

type Task = { id: string; taskName: string; statusLabel: string; createdAt: string; errorMessage: string | null };

export function RecentUserTasks({ limit = 5 }: { limit?: number }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiFetch<{ tasks: Task[] }>(`/api/tool-tasks?limit=${limit}`).then((result) => {
      if (result.ok) setTasks(result.data.tasks);
      setLoading(false);
    });
  }, [limit]);

  if (loading) return <p className="text-sm text-muted">正在加载任务...</p>;
  if (!tasks.length) return <EmptyState title="暂无任务" description="完成一次工具处理后，任务会显示在这里。" />;
  return (
    <div className="space-y-3">
      {tasks.map((task) => (
        <div key={task.id} className="rounded-lg border border-line p-3">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 truncate text-sm font-semibold text-ink">{task.taskName}</p>
            <StatusBadge status={task.statusLabel} />
          </div>
          <p className="mt-1 text-xs text-muted">{new Date(task.createdAt).toLocaleString()}</p>
          {task.statusLabel === "失败" && task.errorMessage ? <p className="mt-1 text-xs text-failure">{task.errorMessage}</p> : null}
        </div>
      ))}
    </div>
  );
}
