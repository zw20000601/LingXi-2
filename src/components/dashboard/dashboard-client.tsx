"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CreditCard, Download, History, KeyRound, Settings, ShieldCheck, UserRound } from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PageShell } from "@/components/layout/page-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";

type User = {
  id: string;
  email: string;
  name: string | null;
  role: string;
};

type Quota = {
  totalQuota: number;
  usedQuota: number;
  remainingQuota: number;
};

type UsageRecord = {
  id: string;
  toolName: string;
  toolType: string;
  status: string;
  message: string | null;
  createdAt: string;
};

type UserTask = {
  id: string;
  taskName: string;
  toolType: string;
  status: string;
  statusLabel: string;
  costQuota: number;
  createdAt: string;
  completedAt: string | null;
  errorMessage: string | null;
  downloadUrl: string | null;
  files: Array<{ id: string; kind: string; safeName: string; originalName: string; mimeType: string; size: number; governanceStatus: string }>;
};

export function DashboardClient() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [records, setRecords] = useState<UsageRecord[]>([]);
  const [tasks, setTasks] = useState<UserTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [code, setCode] = useState("");
  const [redeemMessage, setRedeemMessage] = useState("");
  const [redeemError, setRedeemError] = useState("");
  const [redeeming, setRedeeming] = useState(false);

  const usedRate = quota?.totalQuota ? Math.min(100, Math.round((quota.usedQuota / quota.totalQuota) * 100)) : 0;
  const todayCount = useMemo(() => tasks.filter((task) => task.createdAt.startsWith(new Date().toISOString().slice(0, 10))).length, [tasks]);
  const processingCount = useMemo(() => tasks.filter((task) => task.status === "PENDING" || task.status === "PROCESSING").length, [tasks]);
  const failedCount = useMemo(() => tasks.filter((task) => task.status === "FAILED").length, [tasks]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setAuthError("");
    const meResult = await apiFetch<{ user: User }>("/api/auth/me", { cache: "no-store" });
    if (!meResult.ok) {
      setAuthError(meResult.status === 401 ? "请先登录后查看个人中心" : meResult.error.message);
      setLoading(false);
      return;
    }
    setUser(meResult.data.user);

    const [quotaResult, recordsResult, tasksResult] = await Promise.all([
      apiFetch<{ quota: Quota }>("/api/quota", { cache: "no-store" }),
      apiFetch<{ records: UsageRecord[] }>("/api/usage-records", { cache: "no-store" }),
      apiFetch<{ tasks: UserTask[] }>("/api/tool-tasks?limit=50", { cache: "no-store" }),
    ]);
    if (quotaResult.ok) setQuota(quotaResult.data.quota);
    if (recordsResult.ok) setRecords(recordsResult.data.records);
    if (tasksResult.ok) setTasks(tasksResult.data.tasks);
    setLoading(false);
  }, []);

  async function hideTask(taskId: string) {
    if (!window.confirm("确认隐藏这条历史任务？不会删除文件或审计记录。")) return;
    const result = await apiFetch(`/api/tool-tasks/${taskId}`, { method: "DELETE" });
    if (!result.ok) {
      setRedeemError(result.error.message);
      return;
    }
    setTasks((current) => current.filter((task) => task.id !== taskId));
  }

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function redeem() {
    setRedeeming(true);
    setRedeemError("");
    setRedeemMessage("");
    const result = await apiFetch<{ quota: Quota; message: string }>("/api/activation-codes/redeem", {
      method: "POST",
      body: JSON.stringify({ code }),
    });
    setRedeeming(false);
    if (!result.ok) {
      setRedeemError(result.error.message);
      return;
    }
    setQuota(result.data.quota);
    setRedeemMessage(result.data.message ?? "兑换成功");
    setCode("");
  }

  if (loading) {
    return (
      <>
        <SiteHeader />
        <PageShell>
          <div className="panel rounded-2xl p-6 text-sm text-muted">正在加载个人中心...</div>
        </PageShell>
        <SiteFooter />
      </>
    );
  }

  if (authError) {
    return (
      <>
        <SiteHeader />
        <PageShell>
          <div className="panel rounded-2xl p-8">
            <p className="text-xl font-bold text-ink">需要登录</p>
            <p className="mt-2 text-sm text-muted">{authError}</p>
            <Button className="mt-5" onClick={() => router.push("/login")}>去登录</Button>
          </div>
        </PageShell>
        <SiteFooter />
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      <PageShell>
        <section className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="space-y-4">
            <div className="sidebar-card text-center">
              <span className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-accent-soft text-accent ring-4 ring-white">
                <UserRound className="h-12 w-12" />
              </span>
              <h1 className="mt-4 text-xl font-bold text-ink">{user?.name ?? "灵析用户"}</h1>
              <p className="mt-1 text-sm text-muted">{user?.email}</p>
              <div className="mt-4 flex justify-center gap-2">
                <StatusBadge status={user?.role === "ADMIN" ? "管理员" : "正常"} />
                <StatusBadge status="会员" />
              </div>
            </div>
            <nav className="sidebar-card p-3">
              {[
                { icon: UserRound, label: "账户概览" },
                { icon: CreditCard, label: "卡密兑换" },
                { icon: KeyRound, label: "API 接入信息" },
                { icon: ShieldCheck, label: "安全设置" },
                { icon: History, label: "历史记录" },
                { icon: Bell, label: "消息通知" },
                { icon: Settings, label: "偏好设置" },
              ].map((item, index) => {
                const Icon = item.icon;
                return (
                  <a key={item.label} href="#overview" className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold ${index === 0 ? "bg-accent-soft text-accent" : "text-muted hover:bg-wash hover:text-accent"}`}>
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </a>
                );
              })}
            </nav>
          </aside>

          <div id="overview">
            <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <h2 className="page-title">统一管理额度、任务与账户信息</h2>
                <p className="mt-1 text-sm leading-[22px] text-muted">在这里查看你的使用情况、任务状态、账户信息与会员权益，管理更高效。</p>
              </div>
              <a href="/tools" className="text-sm font-bold text-accent">使用帮助</a>
            </div>
            <div className="grid items-stretch gap-4 md:grid-cols-3">
              <div className="standard-card min-h-[208px]">
                <p className="font-bold text-ink">额度使用</p>
                <div className="mt-5 flex items-center gap-5">
                  <div className="grid h-24 w-24 place-items-center rounded-full bg-[conic-gradient(#1677FF_var(--rate),#E2E8F0_0)] p-2" style={{ "--rate": `${usedRate}%` } as React.CSSProperties}>
                    <div className="grid h-full w-full place-items-center rounded-full bg-white">
                      <span className="text-xl font-bold text-ink">{usedRate}%</span>
                    </div>
                  </div>
                  <div className="text-sm text-muted">
                    <p><span className="text-xl font-bold text-ink">{quota?.usedQuota ?? 0}</span> / {quota?.totalQuota ?? 0} 次</p>
                    <p className="mt-2">剩余额度 {quota?.remainingQuota ?? 0} 次</p>
                    <p className="mt-2">并发额度 3 / 5</p>
                  </div>
                </div>
              </div>
              <div className="standard-card min-h-[208px] flex flex-col">
                <p className="font-bold text-ink">任务统计（今日）</p>
                <div className="mt-6 grid grid-cols-3 gap-4 text-center">
                  <div><p className="text-2xl font-black text-success">{todayCount}</p><p className="mt-1 text-xs text-muted">今日完成</p></div>
                  <div><p className="text-2xl font-black text-orange-600">{processingCount}</p><p className="mt-1 text-xs text-muted">处理中</p></div>
                  <div><p className="text-2xl font-black text-failure">{failedCount}</p><p className="mt-1 text-xs text-muted">失败数</p></div>
                </div>
                <Link href="/dashboard" className="mt-auto block pt-5 text-center text-sm font-bold text-accent">查看全部任务 →</Link>
              </div>
              <div className="standard-card min-h-[208px] flex flex-col">
                <p className="font-bold text-ink">会员权益</p>
                <p className="mt-4 text-sm font-bold text-accent">Pro 会员</p>
                <ul className="mt-3 space-y-2 text-sm text-muted">
                  <li>✓ 额度提升至 300 次 / 月</li>
                  <li>✓ 并发处理提升至 5 个</li>
                  <li>✓ 专属高速通道</li>
                </ul>
                <Button className="mt-auto w-full" variant="secondary">查看权益详情</Button>
              </div>
            </div>

            <section className="mt-6 grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
              <div className="standard-card">
                <h2 className="mb-4 text-lg font-bold text-ink">最近任务</h2>
                {tasks.length ? (
                  <div className="overflow-x-auto">
                    <div className="min-w-[620px]">
                      {tasks.map((task) => (
                        <div key={task.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 border-b border-line py-3 last:border-0">
                          <div>
                            <p className="text-sm font-bold text-ink">{task.files.find((file) => file.kind === "OUTPUT")?.safeName ?? task.taskName}</p>
                            <p className="mt-1 text-xs text-subtle">{task.toolType} · 消耗 {task.costQuota} 次</p>
                            {task.status === "FAILED" && task.errorMessage ? <p className="mt-1 text-xs text-failure">{task.errorMessage}</p> : null}
                          </div>
                          <StatusBadge status={task.statusLabel} />
                          <div className="flex items-center gap-3">
                            {task.downloadUrl ? <a className="text-xs font-bold text-accent" href={task.downloadUrl}>下载</a> : null}
                            <button className="text-xs font-bold text-muted hover:text-failure" onClick={() => void hideTask(task.id)}>隐藏</button>
                            <p className="text-xs text-subtle">{new Date(task.createdAt).toLocaleString()}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <EmptyState title="暂无使用记录" description="开始使用视频、文档或 PPT 工具后，记录会出现在这里。" />
                )}
              </div>
              <aside className="space-y-4">
                <div className="sidebar-card">
                  <h2 className="mb-4 text-lg font-bold text-ink">下载记录</h2>
                  {tasks.filter((task) => task.downloadUrl).length ? tasks.filter((task) => task.downloadUrl).slice(0, 10).map((task) => (
                    <a key={task.id} href={task.downloadUrl ?? "#"} className="flex items-center justify-between border-b border-line py-3 last:border-0">
                      <span className="max-w-[230px] truncate text-sm font-semibold text-ink">{task.files.find((file) => file.kind === "OUTPUT")?.safeName ?? task.taskName}</span>
                      <Download className="h-4 w-4 shrink-0 text-accent" />
                    </a>
                  )) : <p className="text-sm text-muted">暂无可下载记录。</p>}
                </div>
              </aside>
            </section>

            <section className="mt-6 grid items-stretch gap-4 md:grid-cols-4">
              <div className="standard-card flex min-h-[220px] flex-col">
                <CreditCard className="h-7 w-7 text-accent" />
                <p className="mt-4 font-bold text-ink">卡密兑换</p>
                <Input className="mt-3" placeholder="输入卡密" value={code} onChange={(event) => setCode(event.target.value)} />
                {redeemMessage ? <p className="mt-3 rounded-lg bg-success/10 px-3 py-2 text-sm font-medium text-success">{redeemMessage}</p> : null}
                {redeemError ? <p className="mt-3 rounded-lg bg-failure/10 px-3 py-2 text-sm font-medium text-failure">{redeemError}</p> : null}
                <Button className="mt-auto w-full" variant="secondary" onClick={redeem} disabled={redeeming || !code}>{redeeming ? "兑换中..." : "立即兑换"}</Button>
              </div>
              {[
                { title: "API 接入信息", text: "查看 API Key 与接入文档", icon: KeyRound },
                { title: "安全设置", text: "修改密码、绑定手机、登录保护", icon: ShieldCheck },
                { title: "历史记录", text: "查看额度使用与操作记录", icon: History },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link key={item.title} href="/dashboard" className="standard-card flex min-h-[220px] flex-col transition hover:border-accent">
                    <Icon className="h-7 w-7 text-accent" />
                    <p className="mt-4 font-bold text-ink">{item.title}</p>
                    <p className="mt-2 text-sm leading-6 text-muted">{item.text}</p>
                    <p className="mt-auto pt-4 text-sm font-bold text-accent">查看详情 →</p>
                  </Link>
                );
              })}
            </section>
          </div>
        </section>
      </PageShell>
      <SiteFooter />
    </>
  );
}
