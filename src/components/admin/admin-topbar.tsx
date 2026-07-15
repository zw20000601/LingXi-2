import { Search } from "lucide-react";

export function AdminTopbar() {
  return (
    <div className="flex h-16 items-center justify-between border-b border-line bg-white px-4 md:px-6">
      <div>
        <p className="text-sm font-medium text-ink">后台管理</p>
        <p className="text-xs text-muted">真实数据环境</p>
      </div>
      <div className="hidden h-9 w-72 items-center gap-2 rounded-lg border border-line px-3 text-sm text-muted md:flex">
        <Search className="h-4 w-4" />
        搜索用户、任务、卡密
      </div>
    </div>
  );
}
