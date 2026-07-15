"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Download, FileSearch, FolderSearch, Plus, Save, Search } from "lucide-react";
import { AdminDataTable } from "@/components/admin/admin-data-table";
import { AdminStatCard } from "@/components/admin/admin-stat-card";
import { SectionHeading } from "@/components/shared/section-heading";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";

function AdminState({
  loading,
  error,
  children,
}: {
  loading: boolean;
  error: string;
  children: React.ReactNode;
}) {
  if (loading) {
    return <div className="rounded-xl border border-line bg-white p-5 text-sm text-muted">正在加载后台数据...</div>;
  }
  if (error) {
    return (
      <div className="rounded-xl border border-failure/20 bg-failure/10 p-5">
        <p className="font-medium text-failure">无法访问后台数据</p>
        <p className="mt-2 text-sm text-failure">{error}</p>
      </div>
    );
  }
  return <>{children}</>;
}

type AdminStatsPayload = {
  stats: {
    todayVisits: number;
    todayUsageCount: number;
    registeredUsers: number;
    apiCalls: number;
    failedTasks: number;
  };
  recentTasks: Array<{
    id: string;
    taskName: string;
    toolType: string;
    status: string;
    createdAt: string;
    user: { email: string; name: string | null };
  }>;
};

export function AdminStatsClient() {
  const [data, setData] = useState<AdminStatsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    void apiFetch<AdminStatsPayload>("/api/admin/stats").then((result) => {
      setLoading(false);
      if (result.ok) setData(result.data);
      else setError(result.status === 403 ? "当前账号不是管理员。" : result.error.message);
    });
  }, []);

  const stats = data
    ? [
        { label: "今日访问", value: String(data.stats.todayVisits), delta: "待接入" },
        { label: "今日使用次数", value: String(data.stats.todayUsageCount), delta: "实时" },
        { label: "注册用户", value: String(data.stats.registeredUsers), delta: "总数" },
        { label: "API 调用次数", value: String(data.stats.apiCalls), delta: "今日" },
        { label: "失败任务数", value: String(data.stats.failedTasks), delta: "今日" },
      ]
    : [];

  return (
    <AdminState loading={loading} error={error}>
      <div className="space-y-6">
        <SectionHeading title="数据概览" description="来自后台真实 API，访问量仍预留统计接入。" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {stats.map((stat) => <AdminStatCard key={stat.label} {...stat} />)}
        </div>
        {data?.recentTasks.length ? (
          <div>
            <AdminDataTable
              columns={["任务", "类型", "用户", "时间", "状态"]}
              rows={data.recentTasks.map((task) => ({
                "任务": task.taskName,
                "类型": task.toolType,
                "用户": task.user.name ?? task.user.email,
                "时间": new Date(task.createdAt).toLocaleString(),
                "状态": <StatusBadge status={task.status} />,
              }))}
            />
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-white p-8 text-sm text-muted">暂无任务数据。</div>
        )}
      </div>
    </AdminState>
  );
}

type AuditLogItem = {
  id: string;
  actorEmail: string | null;
  action: string;
  targetType: string | null;
  createdAt: string;
};

export function AdminAuditLogsClient() {
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    void apiFetch<{ items: AuditLogItem[] }>("/api/admin/audit-logs?pageSize=10").then((result) => {
      setLoading(false);
      if (result.ok) setItems(result.data.items);
      else setError(result.status === 403 ? "当前账号不是管理员。" : result.error.message);
    });
  }, []);

  return (
    <div className="rounded-xl border border-line bg-white p-5">
      <SectionHeading title="审计日志" description="关键安全和后台操作记录。" />
      {loading ? <p className="text-sm text-muted">正在加载审计日志...</p> : null}
      {error ? <p className="rounded-lg bg-failure/10 px-3 py-2 text-sm text-failure">{error}</p> : null}
      {!loading && !error && items.length ? (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="border-b border-line pb-3 last:border-0">
              <p className="text-sm font-medium text-ink">{item.action}</p>
              <p className="mt-1 text-xs text-muted">{item.actorEmail ?? "system"} · {item.targetType ?? "-"} · {new Date(item.createdAt).toLocaleString()}</p>
            </div>
          ))}
        </div>
      ) : null}
      {!loading && !error && !items.length ? <p className="text-sm text-muted">暂无审计日志。</p> : null}
    </div>
  );
}

type AdminUser = {
  id: string;
  email: string;
  name: string | null;
  role: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
  quota: { totalQuota: number; usedQuota: number; remainingQuota: number } | null;
};

const roleLabels: Record<string, string> = { ADMIN: "管理员", USER: "普通用户" };
const statusLabels: Record<string, string> = { ACTIVE: "正常", DISABLED: "已禁用" };

export function AdminUsersClient() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [operation, setOperation] = useState("");

  const loadUsers = useCallback(async () => {
    const result = await apiFetch<{ users: AdminUser[] }>("/api/admin/users");
    setLoading(false);
    if (result.ok) {
      setUsers(result.data.users);
      setError("");
    } else {
      setError(result.status === 403 ? "当前账号不是管理员。" : result.error.message);
    }
  }, []);

  useEffect(() => { void loadUsers(); }, [loadUsers]);

  const patchUser = useCallback(async (user: AdminUser, endpoint: "quota" | "role" | "status", body: Record<string, unknown>, label: string) => {
    if (!window.confirm(`确认${label}：${user.email}？`)) return;
    setOperation(`${user.id}:${endpoint}`);
    setError("");
    const result = await apiFetch(`/api/admin/users/${user.id}/${endpoint}`, { method: "PATCH", body: JSON.stringify(body) });
    setOperation("");
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    await loadUsers();
  }, [loadUsers]);

  const changeQuota = useCallback((user: AdminUser, operationType: "INCREASE" | "DECREASE" | "SET") => {
    const label = operationType === "INCREASE" ? "增加额度" : operationType === "DECREASE" ? "减少额度" : "设置额度";
    const raw = window.prompt(`${label}（整数）`, operationType === "SET" ? String(user.quota?.remainingQuota ?? 0) : "");
    if (raw === null) return;
    if (!/^\d+$/.test(raw)) {
      setError("额度必须为非负整数。");
      return;
    }
    const value = Number(raw);
    if ((operationType !== "SET" && value < 1) || value > 1_000_000) {
      setError(operationType === "SET" ? "设置额度必须是 0 到 1000000 的整数。" : "增减额度必须是 1 到 1000000 的整数。");
      return;
    }
    void patchUser(user, "quota", { operation: operationType, value }, label);
  }, [patchUser]);

  return (
    <AdminState loading={loading} error={error}>
      <div className="space-y-5">
        <SectionHeading title="用户管理" description="查看真实用户、角色、状态和剩余额度。" />
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white p-3 text-sm text-muted">
          <span className="flex items-center gap-3"><Search className="h-5 w-5" />真实用户数据与权限操作</span>
          <Button variant="secondary" size="sm" onClick={() => void loadUsers()} disabled={loading || Boolean(operation)}>刷新</Button>
        </div>
        {users.length ? (
          <AdminDataTable
            columns={["用户", "邮箱", "角色", "状态", "当前额度", "注册时间", "更新时间", "操作"]}
            rows={users.map((user) => ({
              "用户": user.name ?? "-",
              "邮箱": user.email,
              "角色": roleLabels[user.role] ?? user.role,
              "状态": <StatusBadge status={statusLabels[user.status] ?? user.status} />,
              "当前额度": user.role === "ADMIN" ? `管理员免额度（余额 ${user.quota?.remainingQuota ?? 0}）` : `${user.quota?.remainingQuota ?? 0} 次`,
              "注册时间": new Date(user.createdAt).toLocaleDateString(),
              "更新时间": new Date(user.updatedAt).toLocaleString(),
              "操作": (
                <div className="flex min-w-[260px] flex-wrap gap-2">
                  <Button size="sm" variant="secondary" disabled={Boolean(operation)} onClick={() => changeQuota(user, "INCREASE")}>加额度</Button>
                  <Button size="sm" variant="secondary" disabled={Boolean(operation)} onClick={() => changeQuota(user, "DECREASE")}>减额度</Button>
                  <Button size="sm" variant="secondary" disabled={Boolean(operation)} onClick={() => changeQuota(user, "SET")}>设额度</Button>
                  <Button size="sm" variant="ghost" disabled={Boolean(operation)} onClick={() => void patchUser(user, "role", { role: user.role === "ADMIN" ? "USER" : "ADMIN" }, user.role === "ADMIN" ? "降级为普通用户" : "升级为管理员")}>{user.role === "ADMIN" ? "降级" : "升级"}</Button>
                  <Button size="sm" variant={user.status === "ACTIVE" ? "danger" : "secondary"} disabled={Boolean(operation)} onClick={() => void patchUser(user, "status", { status: user.status === "ACTIVE" ? "DISABLED" : "ACTIVE" }, user.status === "ACTIVE" ? "禁用用户" : "启用用户")}>{user.status === "ACTIVE" ? "禁用" : "启用"}</Button>
                </div>
              ),
            }))}
          />
        ) : (
          <div className="rounded-xl border border-line bg-white p-8 text-sm text-muted">暂无用户。</div>
        )}
      </div>
    </AdminState>
  );
}

type AdminCard = {
  code: string;
  status: string;
  quotaValue: number;
  expiresAt: string | null;
  usedBy: { email: string; name: string | null } | null;
  createdAt: string;
};

export function AdminCardsClient() {
  const [cards, setCards] = useState<AdminCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    void apiFetch<{ cards: AdminCard[] }>("/api/admin/cards").then((result) => {
      setLoading(false);
      if (result.ok) setCards(result.data.cards);
      else setError(result.status === 403 ? "当前账号不是管理员。" : result.error.message);
    });
  }, []);

  return (
    <AdminState loading={loading} error={error}>
      <div className="space-y-5">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <SectionHeading title="卡密管理" description="来自真实卡密表，创建入口保留为后续能力。" />
          <Button><Plus className="h-4 w-4" />创建卡密</Button>
        </div>
        <div className="flex gap-3 rounded-xl border border-line bg-white p-3 text-sm text-muted">
          <Search className="h-5 w-5" />
          搜索卡密、状态、使用用户
        </div>
        {cards.length ? (
          <AdminDataTable
            columns={["卡密", "状态", "面额 / 次数", "过期时间", "使用用户", "创建时间"]}
            rows={cards.map((card) => ({
              "卡密": <span className="font-mono text-xs">{card.code}</span>,
              "状态": <StatusBadge status={card.status} />,
              "面额 / 次数": `${card.quotaValue} 次`,
              "过期时间": card.expiresAt ? new Date(card.expiresAt).toLocaleDateString() : "-",
              "使用用户": card.usedBy?.name ?? card.usedBy?.email ?? "-",
              "创建时间": new Date(card.createdAt).toLocaleDateString(),
            }))}
          />
        ) : (
          <div className="rounded-xl border border-line bg-white p-8 text-sm text-muted">暂无卡密。</div>
        )}
      </div>
    </AdminState>
  );
}

type AdminApiConfig = {
  id: string;
  name: string;
  type: string;
  status: string;
  priority: number;
  maskedKey: string | null;
};

export function AdminApiConfigClient() {
  const [configs, setConfigs] = useState<AdminApiConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    void apiFetch<{ configs: AdminApiConfig[] }>("/api/admin/api-config").then((result) => {
      setLoading(false);
      if (result.ok) setConfigs(result.data.configs);
      else setError(result.status === 403 ? "当前账号不是管理员。" : result.error.message);
    });
  }, []);

  return (
    <AdminState loading={loading} error={error}>
      <div className="space-y-5">
        <SectionHeading title="API配置" description="真实接口只返回 maskedKey，不暴露原始 API Key。" />
        {configs.length ? (
          <div className="grid gap-4">
            {configs.map((item) => (
              <div key={item.id} className="rounded-xl border border-line bg-white p-5">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                  <div>
                    <p className="font-medium text-ink">{item.name}</p>
                    <p className="mt-1 text-xs text-muted">{item.type} · 调用优先级：{item.priority}</p>
                  </div>
                  <StatusBadge status={item.status} />
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-[1fr_140px]">
                  <Input type="password" value={item.maskedKey ?? "未配置"} readOnly aria-label={`${item.name} API Key`} />
                  <Input type="number" value={item.priority} readOnly aria-label={`${item.name} priority`} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-white p-8 text-sm text-muted">暂无 API 配置。</div>
        )}
        <Button><Save className="h-4 w-4" />保存配置</Button>
      </div>
    </AdminState>
  );
}

type AdminAnnouncement = {
  id: string;
  title: string;
  content: string;
  status: string;
  publishedAt: string | null;
};

export function AdminAnnouncementsClient() {
  const [announcements, setAnnouncements] = useState<AdminAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  async function load() {
    setLoading(true);
    const result = await apiFetch<{ announcements: AdminAnnouncement[] }>("/api/admin/announcements");
    setLoading(false);
    if (result.ok) setAnnouncements(result.data.announcements);
    else setError(result.status === 403 ? "当前账号不是管理员。" : result.error.message);
  }

  useEffect(() => {
    void load();
  }, []);

  async function createAnnouncement() {
    setSubmitting(true);
    setError("");
    const result = await apiFetch<{ announcement: AdminAnnouncement }>("/api/admin/announcements", {
      method: "POST",
      body: JSON.stringify({ title, content, status: "DRAFT" }),
    });
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setTitle("");
    setContent("");
    await load();
  }

  return (
    <AdminState loading={loading} error={error}>
      <div className="space-y-5">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <SectionHeading title="公告管理" description="公告列表来自真实后台接口。" />
        </div>
        <div className="rounded-xl border border-line bg-white p-4">
          <div className="grid gap-3 md:grid-cols-[220px_1fr_auto]">
            <Input placeholder="公告标题" value={title} onChange={(event) => setTitle(event.target.value)} />
            <Input placeholder="公告内容" value={content} onChange={(event) => setContent(event.target.value)} />
            <Button onClick={createAnnouncement} disabled={submitting || !title || !content}>
              <Plus className="h-4 w-4" />
              {submitting ? "新增中" : "新增公告"}
            </Button>
          </div>
        </div>
        {announcements.length ? (
          <AdminDataTable
            columns={["公告标题", "发布状态", "发布时间", "操作"]}
            rows={announcements.map((item) => ({
              "公告标题": item.title,
              "发布状态": <StatusBadge status={item.status} />,
              "发布时间": item.publishedAt ? new Date(item.publishedAt).toLocaleString() : "-",
              "操作": <Button size="sm" variant="secondary">编辑</Button>,
            }))}
          />
        ) : (
          <div className="rounded-xl border border-line bg-white p-8 text-sm text-muted">暂无公告。</div>
        )}
      </div>
    </AdminState>
  );
}

type AdminTaskListItem = {
  id: string;
  userId: string;
  taskName: string;
  toolType: string;
  status: string;
  costQuota: number;
  fileCount: number;
  createdAt: string;
  updatedAt: string;
  errorMessage: string | null;
  user: { email: string; name: string | null };
};

export function AdminTaskManagementClient() {
  const [items, setItems] = useState<AdminTaskListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({ status: "", toolType: "", userId: "", createdFrom: "", createdTo: "" });

  const load = useCallback(async (nextFilters = filters) => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ pageSize: "12" });
    Object.entries(nextFilters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    const result = await apiFetch<{ items: AdminTaskListItem[] }>(`/api/admin/tool-tasks?${params.toString()}`);
    setLoading(false);
    if (result.ok) setItems(result.data.items);
    else setError(result.status === 403 ? "Need admin permission." : result.error.message);
  }, [filters]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AdminState loading={loading} error={error}>
      <div className="space-y-5">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <SectionHeading title="Task management" description="Review tool tasks, quota cost, status, and linked files without exposing local paths." />
          <Button variant="secondary" onClick={() => load()}>
            <Search className="h-4 w-4" />
            Refresh
          </Button>
        </div>
        <div className="grid gap-3 rounded-xl border border-line bg-white p-4 md:grid-cols-5">
          <select
            className="h-11 rounded-lg border border-line bg-white px-3 text-sm"
            value={filters.status}
            onChange={(event) => setFilters((value) => ({ ...value, status: event.target.value }))}
          >
            <option value="">All status</option>
            <option value="PENDING">PENDING</option>
            <option value="PROCESSING">PROCESSING</option>
            <option value="SUCCESS">SUCCESS</option>
            <option value="FAILED">FAILED</option>
          </select>
          <select
            className="h-11 rounded-lg border border-line bg-white px-3 text-sm"
            value={filters.toolType}
            onChange={(event) => setFilters((value) => ({ ...value, toolType: event.target.value }))}
          >
            <option value="">All tools</option>
            <option value="VIDEO">VIDEO</option>
            <option value="DOCUMENT">DOCUMENT</option>
            <option value="PPT">PPT</option>
            <option value="PDF">PDF</option>
            <option value="IMAGE">IMAGE</option>
            <option value="AI_TEXT">AI_TEXT</option>
          </select>
          <Input placeholder="userId" value={filters.userId} onChange={(event) => setFilters((value) => ({ ...value, userId: event.target.value }))} />
          <Input type="date" value={filters.createdFrom} onChange={(event) => setFilters((value) => ({ ...value, createdFrom: event.target.value }))} aria-label="created from" />
          <Input type="date" value={filters.createdTo} onChange={(event) => setFilters((value) => ({ ...value, createdTo: event.target.value }))} aria-label="created to" />
          <Button className="md:col-span-5" variant="secondary" onClick={() => load()}>
            Apply filters
          </Button>
        </div>
        {items.length ? (
          <AdminDataTable
            columns={["Task", "Type", "User", "Cost", "Files", "Created", "Status", "Action"]}
            rows={items.map((task) => ({
              Task: <span className="font-mono text-xs">{task.id.slice(0, 10)} · {task.taskName}</span>,
              Type: task.toolType,
              User: task.user.name ?? task.user.email,
              Cost: task.costQuota,
              Files: task.fileCount,
              Created: new Date(task.createdAt).toLocaleString(),
              Status: <StatusBadge status={task.status} />,
              Action: (
                <Button asChild size="sm" variant="secondary">
                  <Link href={`/admin/tasks/${task.id}`}>Detail</Link>
                </Button>
              ),
            }))}
          />
        ) : (
          <div className="rounded-xl border border-line bg-white p-8 text-sm text-muted">No matching tasks.</div>
        )}
      </div>
    </AdminState>
  );
}

type AdminStorageSummary = {
  root: string;
  policy: string;
  taskFileCount: number;
  governance: { ACTIVE: number; REVIEW_REQUESTED: number; DELETED: number };
  totals: { fileCount: number; totalSize: string; expiredCandidates: number };
  directories: Array<{
    name: string;
    path: string;
    fileCount: number;
    totalSize: string;
    expiredCandidates: number;
    expiredSize: string;
    mode: string;
  }>;
  retentionSummary?: {
    candidateCount: number;
    totalCandidateBytes: number;
    totalCandidateSize: string;
    reviewRequestedCount: number;
    missingOnDiskCount: number;
    orphanOnDiskCount: number;
  };
  recentFiles: Array<{
    id: string;
    taskId: string;
    taskType: string;
    taskStatus: string;
    kind: string;
    safeName: string;
    sizeLabel: string;
    governanceStatus: string;
    createdAt: string;
    reviewedAt: string | null;
    deletedAt: string | null;
    downloadAllowed: boolean;
    fileExists: boolean;
  }>;
};

type RetentionDryRunReport = {
  generatedAt: string;
  summary: {
    candidateCount: number;
    totalCandidateBytes: number;
    totalCandidateSize: string;
    activeFileCount: number;
    reviewRequestedCount: number;
    deletedRecordCount: number;
    missingOnDiskCount: number;
    orphanOnDiskCount: number;
    suspiciousTaskFileCount: number;
  };
  policy: {
    successOutputRetentionDays: number;
    failedOutputRetentionDays: number;
    staleProcessingHours: number;
    tmpRetentionHours: number;
    maxDryRunLimit: number;
    maxExportLimit: number;
  };
  candidates: Array<{
    fileId: string | null;
    taskId: string | null;
    taskType: string | null;
    taskStatus: string | null;
    kind: string | null;
    safeName: string;
    sizeLabel: string;
    governanceStatus: string | null;
    ageDays: number;
    reasonCode: string;
    reasonText: string;
    riskLevel: string;
    wouldDelete: boolean;
    fileExists: boolean;
  }>;
  anomalies: Array<{ reasonCode: string; safeName: string; riskLevel: string; reasonText: string }>;
};

type RetentionPolicyForm = {
  successOutputRetentionDays: number;
  failedOutputRetentionDays: number;
  tmpRetentionHours: number;
  staleProcessingHours: number;
  maxDryRunLimit: number;
  maxExportLimit: number;
};

type RetentionPolicyHistoryItem = {
  id: string;
  actorEmail: string | null;
  action: string;
  createdAt: string;
  changedFields: string[];
  oldPolicy: Partial<RetentionPolicyForm>;
  newPolicy: Partial<RetentionPolicyForm>;
};

const defaultRetentionPolicyForm: RetentionPolicyForm = {
  successOutputRetentionDays: 30,
  failedOutputRetentionDays: 7,
  tmpRetentionHours: 24,
  staleProcessingHours: 24,
  maxDryRunLimit: 200,
  maxExportLimit: 1000,
};

export function AdminStorageGovernanceClient() {
  const [data, setData] = useState<AdminStorageSummary | null>(null);
  const [retention, setRetention] = useState<RetentionDryRunReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [retentionLoading, setRetentionLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [policyLoading, setPolicyLoading] = useState(true);
  const [policySaving, setPolicySaving] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [policyHistory, setPolicyHistory] = useState<RetentionPolicyHistoryItem[]>([]);
  const [policyForm, setPolicyForm] = useState<RetentionPolicyForm>(defaultRetentionPolicyForm);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");

  async function loadStorage() {
    setLoading(true);
    const result = await apiFetch<{ storage: AdminStorageSummary }>("/api/admin/storage");
      setLoading(false);
      if (result.ok) setData(result.data.storage);
      else setError(result.status === 403 ? "Need admin permission." : result.error.message);
  }

  useEffect(() => {
    void loadStorage();
    void loadPolicy();
    void loadPolicyHistory();
  }, []);

  async function loadPolicyHistory() {
    setHistoryLoading(true);
    setHistoryError("");
    const result = await apiFetch<{ items: RetentionPolicyHistoryItem[] }>("/api/admin/storage/retention/policy/history?pageSize=5");
    setHistoryLoading(false);
    if (result.ok) setPolicyHistory(result.data.items);
    else setHistoryError(result.status === 403 ? "Need admin permission." : result.error.message);
  }

  async function loadPolicy() {
    setPolicyLoading(true);
    const result = await apiFetch<{ policy: RetentionPolicyForm }>("/api/admin/storage/retention/policy");
    setPolicyLoading(false);
    if (result.ok) {
      setPolicyForm({
        successOutputRetentionDays: result.data.policy.successOutputRetentionDays,
        failedOutputRetentionDays: result.data.policy.failedOutputRetentionDays,
        tmpRetentionHours: result.data.policy.tmpRetentionHours,
        staleProcessingHours: result.data.policy.staleProcessingHours,
        maxDryRunLimit: result.data.policy.maxDryRunLimit,
        maxExportLimit: result.data.policy.maxExportLimit,
      });
    } else {
      setMessage(result.status === 403 ? "Need admin permission." : result.error.message);
    }
  }

  function updatePolicyField(field: keyof RetentionPolicyForm, value: string) {
    setPolicyForm((current) => ({ ...current, [field]: Number(value) }));
  }

  async function savePolicy() {
    setPolicySaving(true);
    setMessage("");
    const result = await apiFetch<{ policy: RetentionPolicyForm }>("/api/admin/storage/retention/policy", {
      method: "PATCH",
      body: JSON.stringify(policyForm),
    });
    setPolicySaving(false);
    if (!result.ok) {
      setMessage(`${result.error.message}. Policy was not saved. No files were deleted.`);
      return;
    }
    setPolicyForm({
      successOutputRetentionDays: result.data.policy.successOutputRetentionDays,
      failedOutputRetentionDays: result.data.policy.failedOutputRetentionDays,
      tmpRetentionHours: result.data.policy.tmpRetentionHours,
      staleProcessingHours: result.data.policy.staleProcessingHours,
      maxDryRunLimit: result.data.policy.maxDryRunLimit,
      maxExportLimit: result.data.policy.maxExportLimit,
    });
    setMessage("Retention policy saved. It only affects dry-run and CSV export; no files were deleted.");
    await Promise.all([loadStorage(), loadRetentionDryRun(), loadPolicyHistory()]);
  }

  async function markReview(fileId: string) {
    setBusyId(fileId);
    setMessage("");
    const result = await apiFetch<{ file: unknown }>(`/api/admin/tool-task-files/${fileId}/review`, {
      method: "PATCH",
      body: JSON.stringify({ reason: "Admin marked for cleanup review" }),
    });
    setBusyId("");
    if (!result.ok) {
      setMessage(result.error.message);
      return;
    }
    setMessage("File marked for cleanup review.");
    await loadStorage();
  }

  async function clearReview(fileId: string) {
    setBusyId(fileId);
    setMessage("");
    const result = await apiFetch<{ file: unknown }>(`/api/admin/tool-task-files/${fileId}/review`, { method: "DELETE" });
    setBusyId("");
    if (!result.ok) {
      setMessage(result.error.message);
      return;
    }
    setMessage("Review mark cleared.");
    await loadStorage();
  }

  async function deleteFile(fileId: string) {
    const confirmText = window.prompt("Type DELETE to permanently remove this output file.");
    if (confirmText !== "DELETE") {
      setMessage("Delete cancelled. Confirmation text must be DELETE.");
      return;
    }
    const reason = window.prompt("Delete reason");
    if (!reason) {
      setMessage("Delete reason required.");
      return;
    }
    setBusyId(fileId);
    setMessage("");
    const result = await apiFetch<{ file: unknown }>(`/api/admin/tool-task-files/${fileId}/delete`, {
      method: "POST",
      body: JSON.stringify({ confirmText, reason }),
    });
    setBusyId("");
    if (!result.ok) {
      setMessage(result.error.message);
      return;
    }
    setMessage("File deleted and audit log written.");
    await loadStorage();
  }

  async function loadRetentionDryRun() {
    setRetentionLoading(true);
    setMessage("");
    const result = await apiFetch<RetentionDryRunReport>("/api/admin/storage/retention/dry-run?limit=50");
    setRetentionLoading(false);
    if (!result.ok) {
      setMessage(`${result.error.message}. No files were deleted.`);
      return;
    }
    setRetention(result.data);
    setMessage("Dry-run report generated. No files were deleted.");
  }

  async function exportRetentionCsv() {
    setExportLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/storage/retention/export.csv?limit=200");
      if (!response.ok) {
        let detail = "CSV export failed. No files were deleted.";
        try {
          const payload = await response.json();
          detail = `${payload?.error?.message ?? detail}. No files were deleted.`;
        } catch {
          // CSV route can fail before JSON parsing only in network-level cases.
        }
        setMessage(detail);
        return;
      }
      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const fileName = disposition.match(/filename="([^"]+)"/)?.[1] ?? "lingxi-retention-dry-run.csv";
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
      setMessage("CSV export started. No files were deleted.");
    } finally {
      setExportLoading(false);
    }
  }

  return (
    <AdminState loading={loading} error={error}>
      <div className="rounded-xl border border-line bg-white p-5">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
          <SectionHeading title="File governance" description="Read-only storage health. Expired files are marked, not deleted." />
          <div className="inline-flex items-center gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm text-muted">
            <FolderSearch className="h-4 w-4" />
            {data?.policy ?? "read-only"}
          </div>
        </div>
        {data ? (
          <div className="mt-5 grid gap-4 lg:grid-cols-[260px_1fr]">
            <div className="rounded-lg border border-line p-4">
              <p className="text-sm text-muted">Tracked ToolTaskFile</p>
              <p className="mt-2 text-2xl font-semibold text-ink">{data.taskFileCount}</p>
              <p className="mt-4 text-sm text-muted">Storage files</p>
              <p className="mt-2 text-2xl font-semibold text-ink">{data.totals.fileCount}</p>
              <p className="mt-1 text-sm text-muted">{data.totals.totalSize}</p>
              {data.retentionSummary ? (
                <div className="mt-5 rounded-lg bg-gray-50 p-3 text-sm text-muted">
                  <p>Dry-run candidates: {data.retentionSummary.candidateCount}</p>
                  <p>Potential free: {data.retentionSummary.totalCandidateSize}</p>
                  <p>Missing: {data.retentionSummary.missingOnDiskCount}</p>
                </div>
              ) : null}
              <div className="mt-5 space-y-2 text-sm text-muted">
                <p>ACTIVE: {data.governance.ACTIVE}</p>
                <p>REVIEW: {data.governance.REVIEW_REQUESTED}</p>
                <p>DELETED: {data.governance.DELETED}</p>
              </div>
            </div>
            <AdminDataTable
              columns={["Area", "Safe path", "Files", "Size", "Expired candidates", "Mode"]}
              rows={data.directories.map((dir) => ({
                Area: dir.name,
                "Safe path": <span className="font-mono text-xs">{dir.path}</span>,
                Files: dir.fileCount,
                Size: dir.totalSize,
                "Expired candidates": `${dir.expiredCandidates} · ${dir.expiredSize}`,
                Mode: dir.mode,
              }))}
            />
          </div>
        ) : null}
        {message ? <p className="mt-4 rounded-lg bg-gray-50 px-3 py-2 text-sm text-muted">{message}</p> : null}
        <div className="mt-6 rounded-xl border border-line bg-white p-5">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
            <SectionHeading title="Retention dry-run" description="Preview cleanup candidates only. This report never deletes files." />
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button variant="secondary" onClick={loadRetentionDryRun} disabled={retentionLoading}>
                <FileSearch className="h-4 w-4" />
                {retentionLoading ? "Generating" : "Generate report"}
              </Button>
              <Button variant="secondary" onClick={exportRetentionCsv} disabled={exportLoading}>
                <Download className="h-4 w-4" />
                {exportLoading ? "Exporting" : "Export CSV"}
              </Button>
            </div>
          </div>
          <p className="mt-2 text-sm text-muted">CSV export contains the dry-run preview only. It never deletes files.</p>
          <div className="mt-4 grid gap-3 md:grid-cols-4">
            {[
              ["Candidates", retention?.summary.candidateCount ?? data?.retentionSummary?.candidateCount ?? 0],
              ["Potential free", retention?.summary.totalCandidateSize ?? data?.retentionSummary?.totalCandidateSize ?? "0 B"],
              ["Missing files", retention?.summary.missingOnDiskCount ?? data?.retentionSummary?.missingOnDiskCount ?? 0],
              ["Orphans", retention?.summary.orphanOnDiskCount ?? data?.retentionSummary?.orphanOnDiskCount ?? 0],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-line p-3">
                <p className="text-xs uppercase text-muted">{label}</p>
                <p className="mt-2 text-lg font-semibold text-ink">{value}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-2 text-sm text-muted md:grid-cols-4">
            <p>SUCCESS output: {retention?.policy.successOutputRetentionDays ?? 30} days</p>
            <p>FAILED output: {retention?.policy.failedOutputRetentionDays ?? 7} days</p>
            <p>tmp files: {retention?.policy.tmpRetentionHours ?? 24} hours</p>
            <p>stale tasks: {retention?.policy.staleProcessingHours ?? 24} hours</p>
          </div>
          <div className="mt-5 rounded-xl border border-line bg-gray-50 p-4">
            <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
              <div>
                <p className="font-medium text-ink">Retention policy</p>
                <p className="mt-1 text-sm text-muted">These values only affect dry-run reports and CSV export. They never delete files automatically.</p>
              </div>
              <Button variant="secondary" onClick={savePolicy} disabled={policySaving || policyLoading}>
                <Save className="h-4 w-4" />
                {policySaving ? "Saving" : "Save policy"}
              </Button>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {[
                ["SUCCESS output days", "successOutputRetentionDays", 1, 365, "Successful output becomes candidate after this many days."],
                ["FAILED output days", "failedOutputRetentionDays", 1, 180, "Failed output becomes candidate after this many days."],
                ["tmp hours", "tmpRetentionHours", 1, 168, "Temporary files become candidates after this many hours."],
                ["stale task hours", "staleProcessingHours", 1, 168, "Pending or processing tasks become suspicious after this many hours."],
                ["dry-run max", "maxDryRunLimit", 10, 1000, "Maximum candidates returned by dry-run API."],
                ["CSV max", "maxExportLimit", 10, 5000, "Maximum candidates exported to CSV."],
              ].map(([label, field, min, max, help]) => (
                <label key={String(field)} className="block rounded-lg border border-line bg-white p-3">
                  <span className="text-sm font-medium text-ink">{label}</span>
                  <Input
                    className="mt-2"
                    type="number"
                    min={Number(min)}
                    max={Number(max)}
                    value={policyForm[field as keyof RetentionPolicyForm]}
                    onChange={(event) => updatePolicyField(field as keyof RetentionPolicyForm, event.target.value)}
                    disabled={policyLoading}
                  />
                  <span className="mt-2 block text-xs text-muted">{help}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="mt-5 rounded-xl border border-line bg-white p-4">
            <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
              <SectionHeading title="Policy history" description="Recent admin changes from AuditLog. Sensitive metadata is not shown." />
              <Button variant="secondary" onClick={loadPolicyHistory} disabled={historyLoading}>
                <Search className="h-4 w-4" />
                {historyLoading ? "Loading" : "Refresh"}
              </Button>
            </div>
            {historyError ? <p className="mt-3 rounded-lg bg-failure/10 p-3 text-sm text-failure">{historyError}</p> : null}
            {historyLoading ? <p className="mt-3 text-sm text-muted">Loading policy history...</p> : null}
            {!historyLoading && !historyError && policyHistory.length ? (
              <div className="mt-4 space-y-3">
                {policyHistory.map((item) => (
                  <div key={item.id} className="rounded-lg border border-line p-3">
                    <div className="flex flex-col justify-between gap-2 md:flex-row md:items-start">
                      <div>
                        <p className="text-sm font-medium text-ink">{item.actorEmail ?? "system"}</p>
                        <p className="mt-1 text-xs text-muted">{new Date(item.createdAt).toLocaleString()}</p>
                      </div>
                      <StatusBadge status={item.action} />
                    </div>
                    <div className="mt-3 grid gap-2 md:grid-cols-2">
                      {item.changedFields.length ? item.changedFields.map((field) => (
                        <div key={field} className="rounded-md bg-gray-50 p-2 text-xs">
                          <p className="font-medium text-ink">{field}</p>
                          <p className="mt-1 text-muted">
                            {String(item.oldPolicy[field as keyof RetentionPolicyForm] ?? "-")} to {String(item.newPolicy[field as keyof RetentionPolicyForm] ?? "-")}
                          </p>
                        </div>
                      )) : (
                        <p className="text-sm text-muted">No changed fields captured.</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
            {!historyLoading && !historyError && !policyHistory.length ? (
              <p className="mt-4 rounded-lg bg-gray-50 p-4 text-sm text-muted">No retention policy changes yet.</p>
            ) : null}
          </div>
          {retention?.candidates.length ? (
            <div className="mt-5">
              <AdminDataTable
                columns={["File", "Kind", "Size", "Reason", "Risk", "Preview"]}
                rows={retention.candidates.map((item) => ({
                  File: <span className="block max-w-[280px] break-all font-mono text-xs">{item.safeName}</span>,
                  Kind: item.kind ?? "-",
                  Size: item.sizeLabel,
                  Reason: <span className="text-xs">{item.reasonCode}</span>,
                  Risk: <StatusBadge status={item.riskLevel} />,
                  Preview: item.wouldDelete ? "dry-run only" : "report only",
                }))}
              />
            </div>
          ) : retention ? (
            <p className="mt-5 rounded-lg bg-gray-50 p-4 text-sm text-muted">No cleanup candidates. No files were deleted.</p>
          ) : null}
        </div>
        {data?.recentFiles.length ? (
          <div className="mt-6">
            <SectionHeading title="Recent files" description="Admin-only file lifecycle controls. Physical delete requires typed confirmation." />
            <AdminDataTable
              columns={["File", "Kind", "Task", "Size", "Exists", "Governance", "Created", "Action"]}
              rows={data.recentFiles.map((file) => ({
                File: <span className="block max-w-[280px] break-all font-mono text-xs">{file.safeName}</span>,
                Kind: file.kind,
                Task: `${file.taskType} · ${file.taskStatus}`,
                Size: file.sizeLabel,
                Exists: file.fileExists ? "yes" : "no",
                Governance: <StatusBadge status={file.governanceStatus} />,
                Created: new Date(file.createdAt).toLocaleString(),
                Action: (
                  <div className="flex flex-wrap gap-2">
                    {file.governanceStatus === "ACTIVE" ? (
                      <Button size="sm" variant="secondary" disabled={busyId === file.id} onClick={() => markReview(file.id)}>
                        Mark review
                      </Button>
                    ) : null}
                    {file.governanceStatus === "REVIEW_REQUESTED" ? (
                      <>
                        <Button size="sm" variant="secondary" disabled={busyId === file.id} onClick={() => clearReview(file.id)}>
                          Clear
                        </Button>
                        {file.kind === "OUTPUT" ? (
                          <Button size="sm" variant="danger" disabled={busyId === file.id} onClick={() => deleteFile(file.id)}>
                            Delete
                          </Button>
                        ) : null}
                      </>
                    ) : null}
                    {file.governanceStatus === "DELETED" ? <span className="text-xs text-muted">No action</span> : null}
                  </div>
                ),
              }))}
            />
          </div>
        ) : null}
      </div>
    </AdminState>
  );
}

type AdminTaskDetail = AdminTaskListItem & {
  inputUrl: string | null;
  outputUrl: string | null;
  completedAt: string | null;
  errorCode: string | null;
  files: Array<{
    id: string;
    kind: string;
    originalName: string;
    safeName: string;
    mimeType: string;
    sizeLabel: string;
    storagePath: string | null;
    createdAt: string;
  }>;
  usageRecords: Array<{
    id: string;
    taskId: string | null;
    toolName: string;
    costQuota: number;
    status: string;
    message: string | null;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    actorEmail: string | null;
    targetType: string | null;
    targetId: string | null;
    createdAt: string;
  }>;
};

export function AdminTaskDetailClient({ taskId }: { taskId: string }) {
  const [task, setTask] = useState<AdminTaskDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    void apiFetch<{ task: AdminTaskDetail }>(`/api/admin/tool-tasks/${taskId}`).then((result) => {
      setLoading(false);
      if (result.ok) setTask(result.data.task);
      else setError(result.status === 403 ? "Need admin permission." : result.error.message);
    });
  }, [taskId]);

  return (
    <AdminState loading={loading} error={error}>
      {task ? (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <SectionHeading title="Task detail" description="Admin-only task, file, quota, and audit view." />
            <Button asChild variant="secondary">
              <Link href="/admin">Back to data</Link>
            </Button>
          </div>
          <div className="grid gap-4 lg:grid-cols-4">
            {[
              ["Task ID", task.id],
              ["User ID", task.userId],
              ["Tool", task.toolType],
              ["Cost", `${task.costQuota}`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-line bg-white p-4">
                <p className="text-xs uppercase text-muted">{label}</p>
                <p className="mt-2 break-all font-mono text-sm text-ink">{value}</p>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-line bg-white p-5">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={task.status} />
              <span className="text-sm text-muted">Created {new Date(task.createdAt).toLocaleString()}</span>
              <span className="text-sm text-muted">Updated {new Date(task.updatedAt).toLocaleString()}</span>
              {task.completedAt ? <span className="text-sm text-muted">Completed {new Date(task.completedAt).toLocaleString()}</span> : null}
            </div>
            {task.errorMessage ? (
              <div className="mt-4 rounded-lg bg-failure/10 p-3 text-sm text-failure">
                {task.errorCode ?? "TASK_ERROR"} · {task.errorMessage}
              </div>
            ) : null}
          </div>
          <AdminDataTable
            columns={["Kind", "Original", "Safe name", "MIME", "Size", "Storage path"]}
            rows={task.files.map((file) => ({
              Kind: file.kind,
              Original: file.originalName,
              "Safe name": <span className="font-mono text-xs">{file.safeName}</span>,
              MIME: file.mimeType,
              Size: file.sizeLabel,
              "Storage path": <span className="font-mono text-xs">{file.storagePath}</span>,
            }))}
          />
          <AdminDataTable
            columns={["Record", "Task ID", "Tool", "Cost", "Status", "Message"]}
            rows={task.usageRecords.map((record) => ({
              Record: <span className="font-mono text-xs">{record.id.slice(0, 10)}</span>,
              "Task ID": <span className="font-mono text-xs">{record.taskId ?? "-"}</span>,
              Tool: record.toolName,
              Cost: record.costQuota,
              Status: <StatusBadge status={record.status} />,
              Message: record.message ?? "-",
            }))}
          />
          <AdminDataTable
            columns={["Action", "Actor", "Target", "Time"]}
            rows={task.auditLogs.map((log) => ({
              Action: log.action,
              Actor: log.actorEmail ?? "system",
              Target: `${log.targetType ?? "-"} · ${log.targetId ?? "-"}`,
              Time: new Date(log.createdAt).toLocaleString(),
            }))}
          />
        </div>
      ) : null}
    </AdminState>
  );
}
