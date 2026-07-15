import { Copy, Download, FileText, Link2, ShieldCheck, Sparkles } from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { RecentUserTasks } from "@/components/tools/recent-user-tasks";
import { VideoTaskCreator } from "@/components/tools/tool-task-actions";

export default function VideoToolPage() {
  return (
    <>
      <SiteHeader />
      <PageShell>
        <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <h1 className="page-title">提取公开视频的基础信息</h1>
            <p className="mt-1 max-w-3xl text-sm leading-[22px] text-muted">
              第一阶段仅展示合规 mock 流程，不做绕过平台限制、登录、DRM 或水印破解能力。
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {[
                ["高效解析", "快速提取关键信息"],
                ["稳定可靠", "多平台兼容，成功率高"],
                ["安全合规", "仅处理公开视频，不触碰受限内容"],
              ].map(([title, text]) => (
                <div key={title} className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-accent-soft text-accent">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-ink">{title}</p>
                    <p className="text-xs text-subtle">{text}</p>
                  </div>
                </div>
              ))}
            </div>

            <section className="large-card mt-6">
              <div className="flex items-center gap-3">
                <Link2 className="h-5 w-5 text-accent" />
                <h2 className="font-bold text-ink">视频链接输入</h2>
              </div>
              <VideoTaskCreator />
              <div className="mt-5 flex flex-wrap items-center gap-3 text-xs font-medium text-muted">
                <span className="font-bold text-ink">支持平台</span>
                {["公开视频", "课程链接", "企业素材库", "本地文件（开发中）"].map((item) => (
                  <span key={item} className="rounded-full border border-line bg-wash px-3 py-2">{item}</span>
                ))}
              </div>
            </section>

            <section className="large-card mt-4">
              <h2 className="mb-5 text-lg font-bold text-ink">解析结果</h2>
              <div className="grid gap-5 md:grid-cols-[220px_minmax(0,1fr)]">
                <div className="relative aspect-video overflow-hidden rounded-xl bg-[linear-gradient(135deg,#9ccfff,#1677ff_48%,#0f172a)]">
                  <div className="absolute inset-0 grid place-items-center">
                    <span className="grid h-14 w-14 place-items-center rounded-full bg-black/35 text-white">
                      <Sparkles className="h-7 w-7" />
                    </span>
                  </div>
                  <span className="absolute bottom-3 right-3 rounded bg-black/70 px-2 py-1 text-xs font-semibold text-white">14:28</span>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-ink">人工智能基础入门：从概念到应用实践</h3>
                  <p className="mt-2 text-sm text-subtle">发布者：AI Studio · 发布时间：2024-05-18 · 时长：14:28</p>
                  <p className="mt-4 text-sm font-bold text-ink">文案摘要</p>
                  <p className="mt-2 text-sm leading-7 text-muted">
                    本视频系统介绍人工智能的基本概念、核心技术与应用场景，适合用于信息提取、学习笔记和课程摘要整理。
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3 md:justify-end">
                    <Button size="sm"><Copy className="h-4 w-4" />复制摘要</Button>
                    <Button size="sm" variant="secondary"><Download className="h-4 w-4" />下载全文</Button>
                  </div>
                </div>
              </div>
              <div className="mt-6 border-t border-line pt-5">
                <p className="mb-3 text-sm font-bold text-ink">字幕 / 时间线摘要</p>
                <div className="grid gap-2 text-sm leading-5 text-muted">
                  {[
                    "00:00 介绍课程目标与人工智能的定义",
                    "01:35 机器学习的基本原理与分类",
                    "04:20 深度学习与神经网络基础",
                    "07:48 数据准备与特征工程要点",
                    "11:32 实际应用案例与效果分析",
                  ].map((line) => (
                    <p key={line}><span className="font-bold text-accent">{line.slice(0, 5)}</span>{line.slice(5)}</p>
                  ))}
                </div>
                <Button className="mt-5" size="sm" variant="secondary">查看完整字幕</Button>
              </div>
            </section>
          </div>

          <aside className="space-y-4">
            <div className="sidebar-card">
              <h2 className="mb-5 text-lg font-bold text-ink">任务状态</h2>
              <p className="text-sm text-muted">任务状态来自当前账号真实 ToolTask 数据。</p>
              <div className="mt-4"><RecentUserTasks limit={3} /></div>
            </div>
            <div className="sidebar-card">
              <h2 className="mb-4 text-lg font-bold text-ink">最近任务</h2>
              <RecentUserTasks />
              <Button className="mt-5 w-full" variant="secondary">
                <FileText className="h-4 w-4" />
                查看全部任务
              </Button>
            </div>
          </aside>
        </section>
      </PageShell>
      <SiteFooter />
    </>
  );
}
