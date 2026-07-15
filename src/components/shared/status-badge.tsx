import { cn } from "@/lib/utils";
import type { TaskStatus } from "@/types";

const tone: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 ring-1 ring-amber-100",
  processing: "bg-accent-soft text-accent ring-1 ring-blue-100",
  success: "bg-success/10 text-success ring-1 ring-success/20",
  failed: "bg-failure/10 text-failure ring-1 ring-failure/20",
  可用: "bg-success/10 text-success ring-1 ring-success/20",
  开发中: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
  预留: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
  会员: "bg-violet-50 text-violet-700 ring-1 ring-violet-100",
  正常: "bg-success/10 text-success ring-1 ring-success/20",
  冻结: "bg-failure/10 text-failure ring-1 ring-failure/20",
  未使用: "bg-accent-soft text-accent ring-1 ring-blue-100",
  已使用: "bg-success/10 text-success ring-1 ring-success/20",
  过期: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
  草稿: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
  已发布: "bg-success/10 text-success ring-1 ring-success/20",
  PENDING: "bg-amber-50 text-amber-700 ring-1 ring-amber-100",
  PROCESSING: "bg-accent-soft text-accent ring-1 ring-blue-100",
  SUCCESS: "bg-success/10 text-success ring-1 ring-success/20",
  FAILED: "bg-failure/10 text-failure ring-1 ring-failure/20",
  ACTIVE: "bg-success/10 text-success ring-1 ring-success/20",
  DISABLED: "bg-failure/10 text-failure ring-1 ring-failure/20",
  UNUSED: "bg-accent-soft text-accent ring-1 ring-blue-100",
  USED: "bg-success/10 text-success ring-1 ring-success/20",
  EXPIRED: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
  REVIEW_REQUESTED: "bg-amber-50 text-amber-700 ring-1 ring-amber-100",
  DELETED: "bg-failure/10 text-failure ring-1 ring-failure/20",
  LOW: "bg-success/10 text-success ring-1 ring-success/20",
  MEDIUM: "bg-amber-50 text-amber-700 ring-1 ring-amber-100",
  HIGH: "bg-failure/10 text-failure ring-1 ring-failure/20",
  ENABLED: "bg-success/10 text-success ring-1 ring-success/20",
  DRAFT: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
  PUBLISHED: "bg-success/10 text-success ring-1 ring-success/20",
  ARCHIVED: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
};

const label: Record<string, string> = {
  pending: "等待中",
  processing: "进行中",
  success: "已完成",
  failed: "失败",
  PENDING: "等待中",
  PROCESSING: "处理中",
  SUCCESS: "成功",
  FAILED: "失败",
};

export function StatusBadge({ status }: { status: TaskStatus | string }) {
  return (
    <span className={cn("inline-flex rounded-md px-2 py-1 text-xs font-semibold", tone[status] ?? tone.pending)}>
      {label[status] ?? status}
    </span>
  );
}
