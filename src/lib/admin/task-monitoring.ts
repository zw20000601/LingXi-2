import { TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/db";

export class MonitoringQueryError extends Error {
  constructor(message: string) {
    super(message);
  }
}

function parseDate(value: string | null, label: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new MonitoringQueryError(`${label} 无效`);
  return date;
}

export function parseMonitoringRange(params: URLSearchParams) {
  const from = parseDate(params.get("from"), "开始时间");
  const to = parseDate(params.get("to"), "结束时间");
  if (from && to && from > to) throw new MonitoringQueryError("开始时间不能晚于结束时间");
  if (from || to) return { from, to };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return { from: today, to: null };
}

export async function getTaskMonitoring(params: URLSearchParams) {
  const { from, to } = parseMonitoringRange(params);
  const tasks = await prisma.toolTask.findMany({
    where: { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } },
    select: { taskName: true, toolType: true, status: true, createdAt: true, completedAt: true },
  });
  const completed = tasks.filter((task) => task.status === TaskStatus.SUCCESS || task.status === TaskStatus.FAILED);
  const successCount = tasks.filter((task) => task.status === TaskStatus.SUCCESS).length;
  const failedCount = tasks.filter((task) => task.status === TaskStatus.FAILED).length;
  const durations = completed.flatMap((task) => task.completedAt ? [task.completedAt.getTime() - task.createdAt.getTime()] : []);
  const tools = new Map<string, { toolName: string; toolType: string; total: number; success: number; failed: number }>();
  for (const task of tasks) {
    const key = `${task.toolType}:${task.taskName}`;
    const item = tools.get(key) ?? { toolName: task.taskName, toolType: task.toolType, total: 0, success: 0, failed: 0 };
    item.total += 1;
    if (task.status === TaskStatus.SUCCESS) item.success += 1;
    if (task.status === TaskStatus.FAILED) item.failed += 1;
    tools.set(key, item);
  }
  return {
    range: { from: from?.toISOString() ?? null, to: to?.toISOString() ?? null },
    summary: {
      total: tasks.length,
      success: successCount,
      failed: failedCount,
      successRate: completed.length ? Math.round((successCount / completed.length) * 10000) / 100 : null,
      averageDurationMs: durations.length ? Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length) : null,
    },
    byTool: Array.from(tools.values()).sort((a, b) => b.total - a.total || a.toolName.localeCompare(b.toolName)),
  };
}
