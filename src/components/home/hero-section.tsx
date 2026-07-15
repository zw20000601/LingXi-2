import Link from "next/link";
import { CheckCircle2, Clock3, FileText, Layers3, PlayCircle, Presentation, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";

export function HeroSection() {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div className="absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-accent-soft/70 to-transparent" />
      <div className="relative mx-auto grid items-stretch gap-6 px-0 pb-6 pt-8 lg:grid-cols-[minmax(0,42fr)_minmax(0,58fr)] lg:pt-8">
        <div className="flex flex-col justify-center">
          <h1 className="page-title max-w-[480px]">
            一个入口，解决视频、文档与 PPT 处理需求
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-[22px] text-muted">
            灵析集视频处理、文档转换与 PPT 工具于一体，高效、稳定、安全，帮助你的工作与学习更轻松。
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/tools">开始使用</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/tools">查看全部工具</Link>
            </Button>
          </div>
        </div>
        <div className="large-card flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-line pb-4">
            <h2 className="text-lg font-bold text-ink">我的任务</h2>
            <span className="text-xs font-semibold text-accent">今日概览</span>
          </div>
          <div className="grid grid-cols-2 gap-3 border-b border-line py-4 sm:grid-cols-4">
            {[
              { icon: PlayCircle, label: "进行中", value: "1", color: "text-accent bg-accent-soft" },
              { icon: Clock3, label: "等待中", value: "2", color: "text-orange-600 bg-orange-50" },
              { icon: CheckCircle2, label: "今日完成", value: "6", color: "text-success bg-success/10" },
              { icon: Layers3, label: "并发额度", value: "3/5", color: "text-violet-600 bg-violet-50" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="flex items-center gap-3">
                  <span className={`grid h-9 w-9 place-items-center rounded-full ${item.color}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-xs text-subtle">{item.label}</p>
                    <p className="text-xl font-bold text-ink">{item.value}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="pt-4">
            <p className="mb-3 text-sm font-bold text-ink">最近任务</p>
            {[
              ["视频信息提取", "进行中", "68%", "bg-accent"],
              ["Word 转 PDF", "已完成", "100%", "bg-success"],
              ["PPT 转 PDF", "已完成", "100%", "bg-success"],
            ].map(([name, status, width, color]) => (
              <div key={name} className="grid min-h-[58px] grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-line py-3 text-sm last:border-0">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{name}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="task-progress w-full max-w-[180px]">
                      <span className={color} style={{ width }} />
                    </div>
                    <span className="text-xs font-medium text-subtle">{width}</span>
                  </div>
                </div>
                <span className="text-xs font-semibold text-accent">{status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
