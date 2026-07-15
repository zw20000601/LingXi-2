"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock3, PlayCircle, Star } from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PageShell } from "@/components/layout/page-shell";
import { ToolCard } from "@/components/tools/tool-card";
import { tools } from "@/lib/mock-data";

const tabs = ["全部", "视频工具", "文档转换", "PPT 工具"];

export default function ToolsPage() {
  const [category, setCategory] = useState("全部");
  const filtered = useMemo(() => {
    if (category === "全部") return tools.filter((tool) => ["视频工具", "文档转换", "PPT 工具", "PDF 工具"].includes(tool.category));
    if (category === "文档转换") return tools.filter((tool) => ["文档转换", "PDF 工具"].includes(tool.category));
    return tools.filter((tool) => tool.category === category);
  }, [category]);

  return (
    <>
      <SiteHeader />
      <PageShell>
        <section className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)_240px] lg:items-start">
          <div className="lg:col-span-2">
            <h1 className="page-title">按场景找到合适的处理工具</h1>
            <p className="mt-1 text-sm leading-[22px] text-muted">聚合视频、文档和 PPT 处理能力。</p>
            <div className="mt-5 flex flex-wrap gap-3">
              {tabs.map((tab) => (
                <button
                  key={tab}
                  className={`rounded-lg border px-6 py-3 text-sm font-bold transition ${category === tab ? "border-accent bg-accent text-white shadow-[0_10px_24px_rgba(22,119,255,0.18)]" : "border-line bg-white text-muted hover:border-accent hover:text-accent"}`}
                  onClick={() => setCategory(tab)}
                  type="button"
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <aside className="sidebar-card row-span-2 h-full">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-ink">今日任务</h2>
              <Link href="/dashboard" className="text-sm font-bold text-accent">查看全部 <ArrowRight className="inline h-4 w-4" /></Link>
            </div>
            <div className="mt-5 space-y-4">
              {[
                { icon: PlayCircle, label: "进行中", value: "1", color: "text-accent bg-accent-soft" },
                { icon: Clock3, label: "等待中", value: "2", color: "text-orange-600 bg-orange-50" },
                { icon: CheckCircle2, label: "今日完成", value: "6", color: "text-success bg-success/10" },
                { icon: Star, label: "额度使用", value: "3/5", color: "text-violet-600 bg-violet-50" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="flex items-center justify-between">
                    <span className="flex items-center gap-3 text-sm font-medium text-muted">
                      <span className={`grid h-8 w-8 place-items-center rounded-full ${item.color}`}><Icon className="h-4 w-4" /></span>
                      {item.label}
                    </span>
                    <span className="text-xl font-bold text-ink">{item.value}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-6 border-t border-line pt-5">
              <h2 className="font-bold text-ink">热门使用</h2>
              {tools.filter((tool) => tool.usage).sort((a, b) => b.usage - a.usage).slice(0, 5).map((tool, index) => (
                <div key={tool.id} className="flex items-center justify-between border-b border-line py-3 last:border-0">
                  <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-ink">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-xs text-white">{index + 1}</span>
                    <span className="truncate">{tool.name}</span>
                  </span>
                  <span className="text-xs text-subtle">{tool.usage.toLocaleString()} 次</span>
                </div>
              ))}
              <Link href="/tools" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-accent">查看全部排行 <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </aside>

          <aside className="sidebar-card h-full">
            <h2 className="mb-4 font-bold text-ink">推荐组合 / 高频场景</h2>
            {[
              ["视频提取 → 文档整理", "提取视频关键信息，一键生成文档", "/tools/video"],
              ["PPT 转 PDF → 分享归档", "将演示文稿转为 PDF，便于分享", "/tools/ppt"],
              ["PDF 合并 → 统一管理", "合并多个 PDF，集中管理更高效", "/tools/document"],
              ["PPT 大纲生成 → 快速写作", "从 PPT 生成大纲，提高内容产出效率", "/tools/ppt"],
            ].map(([title, text, href]) => (
              <Link key={title} href={href} className="compact-card mb-3 flex min-h-[116px] flex-col transition hover:border-accent hover:bg-accent-soft">
                <p className="truncate text-sm font-bold text-ink">{title}</p>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted">{text}</p>
                <p className="mt-auto pt-2 text-xs font-bold text-accent">去使用 <ArrowRight className="inline h-3 w-3" /></p>
              </Link>
            ))}
          </aside>

          <div>
            <h2 className="mb-4 section-title">全部工具</h2>
            <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {filtered.map((tool) => <ToolCard key={tool.id} tool={tool} />)}
            </div>
          </div>
        </section>
      </PageShell>
      <SiteFooter />
    </>
  );
}
