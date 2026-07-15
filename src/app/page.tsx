import Link from "next/link";
import { FileText, Film, Presentation } from "lucide-react";
import { HeroSection } from "@/components/home/hero-section";
import { MembershipSection } from "@/components/home/membership-section";
import { ToolHighlights } from "@/components/home/tool-highlights";
import { WorkflowSection } from "@/components/home/workflow-section";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PageShell } from "@/components/layout/page-shell";

export default function HomePage() {
  const entries = [
    { href: "/tools/video", title: "视频工具", text: "视频格式转换、信息提取、压缩、合并等多种功能", icon: Film, tone: "bg-accent-soft text-accent" },
    { href: "/tools/document", title: "文档转换", text: "多种文档格式互转，快速稳定，保留原始排版", icon: FileText, tone: "bg-accent-soft text-accent" },
    { href: "/tools/ppt", title: "PPT 工具", text: "PPT 转换、合并、提取等，让演示文稿处理更高效", icon: Presentation, tone: "bg-orange-50 text-orange-600" },
  ];

  return (
    <>
      <SiteHeader />
      <PageShell className="py-0">
        <HeroSection />
        <section className="grid items-stretch gap-4 py-6 md:grid-cols-3">
          {entries.map((entry) => {
            const Icon = entry.icon;
            return (
              <Link key={entry.href} href={entry.href} className="standard-card flex min-h-[132px] items-center gap-4 transition hover:border-accent/50">
                <span className={`grid h-16 w-16 shrink-0 place-items-center rounded-xl ${entry.tone}`}><Icon className="h-9 w-9" /></span>
                <div className="min-w-0">
                  <h2 className="card-title truncate">{entry.title}</h2>
                  <p className="mt-1 line-clamp-2 text-sm leading-5 text-muted">{entry.text}</p>
                  <p className="mt-2 text-xs font-bold text-accent">进入工具 →</p>
                </div>
              </Link>
            );
          })}
        </section>
        <section className="grid items-stretch gap-6 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          <ToolHighlights />
          <WorkflowSection />
        </section>
        <section className="py-6 pb-8"><MembershipSection /></section>
      </PageShell>
      <SiteFooter />
    </>
  );
}
