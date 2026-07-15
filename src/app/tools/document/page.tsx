import { Download, LockKeyhole, RefreshCw, ShieldCheck, UploadCloud } from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { documentTypes } from "@/lib/mock-data";
import { SectionHeading } from "@/components/shared/section-heading";
import { RecentUserTasks } from "@/components/tools/recent-user-tasks";
import { DocumentTaskCreator } from "@/components/tools/tool-task-actions";
import { PdfToolsPanel } from "@/components/tools/pdf-tools-panel";
import { OfficeConvertPanel } from "@/components/tools/office-convert-panel";
import { UrlToPdfPanel } from "@/components/tools/url-to-pdf-panel";

export default function DocumentToolPage() {
  return (
    <>
      <SiteHeader />
      <PageShell>
        <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="page-title">把文件处理成可靠可交付的格式</h1>
            <p className="mt-1 max-w-3xl text-sm leading-[22px] text-muted">上传文件、选择转换类型、查看任务状态，全程安全高效。</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="soft-panel rounded-xl p-4">
              <div className="flex items-center gap-3">
                <LockKeyhole className="h-6 w-6 text-accent" />
                <div>
                  <p className="font-bold text-ink">安全校验</p>
                  <p className="mt-1 text-sm text-muted">格式、大小与危险文件检查</p>
                </div>
              </div>
            </div>
            <div className="soft-panel rounded-xl p-4">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-6 w-6 text-accent" />
                <div>
                  <p className="font-bold text-ink">不永久保存</p>
                  <p className="mt-1 text-sm text-muted">文件生命周期受后台治理</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="large-card mt-6 flex min-h-[186px] items-center border border-dashed border-accent/35 bg-white/86 py-6 shadow-soft">
          <div className="mx-auto flex max-w-xl flex-col items-center text-center">
            <span className="grid h-20 w-20 place-items-center rounded-2xl bg-accent-soft text-accent">
              <UploadCloud className="h-10 w-10" />
            </span>
            <h2 className="mt-3 card-title">点击或拖拽文件到此处上传</h2>
            <p className="mt-1 line-clamp-2 text-sm leading-5 text-muted">支持 Word、Excel、HTML、Markdown、PDF、PPT、图片等格式。真实转换请使用下方工具面板。</p>
            <Button className="mt-3" asChild>
              <a href="#real-converters">选择转换工具</a>
            </Button>
            <p className="mt-2 text-xs text-subtle">单个文件最大按后端安全策略校验；图片转 PDF 支持最多 20 张、总大小 50MB。</p>
          </div>
        </section>

        <section id="real-converters" className="mt-6 grid gap-4 xl:grid-cols-[220px_minmax(0,1fr)_420px]">
          <aside className="sidebar-card h-fit">
            <SectionHeading title="转换类型" />
            <div className="grid gap-2">
              <p className="px-1 pt-1 text-xs font-bold uppercase tracking-wide text-subtle">文档转换</p>
              {documentTypes.slice(0, 5).map((type, index) => (
                <a key={type} href="#office-converters" className={`rounded-lg border px-3 py-3 text-left text-sm font-semibold transition ${index === 0 ? "border-accent bg-accent-soft text-accent" : "border-line bg-white text-muted hover:border-accent hover:text-accent"}`}>
                  {type}
                </a>
              ))}
              <p className="px-1 pt-3 text-xs font-bold uppercase tracking-wide text-subtle">PDF 工具</p>
              {documentTypes.slice(5, 12).map((type) => (
                <a key={type} href="#pdf-tools" className="rounded-lg border border-line bg-white px-3 py-3 text-left text-sm font-semibold text-muted transition hover:border-accent hover:text-accent">
                  {type}
                </a>
              ))}
              <p className="px-1 pt-3 text-xs font-bold uppercase tracking-wide text-subtle">网页转换</p>
              {documentTypes.slice(12).map((type) => (
                <a key={type} href="#url-converter" className="rounded-lg border border-line bg-white px-3 py-3 text-left text-sm font-semibold text-muted transition hover:border-accent hover:text-accent">
                  {type}
                </a>
              ))}
            </div>
            <div className="mt-5 rounded-xl bg-wash p-4">
              <p className="text-sm font-bold text-ink">额度使用情况</p>
              <p className="mt-2 text-sm text-muted">本月额度 <span className="font-bold text-accent">126 / 300 次</span></p>
              <div className="mt-3 task-progress"><span className="w-[42%] bg-accent" /></div>
            </div>
          </aside>

          <div className="space-y-5">
            <div id="office-converters">
              <OfficeConvertPanel />
            </div>
            <div id="url-converter"><UrlToPdfPanel /></div>
            <div id="pdf-tools">
              <PdfToolsPanel />
            </div>
          </div>

          <aside className="space-y-4">
            <div className="sidebar-card">
              <div className="flex items-center justify-between gap-3">
                <SectionHeading title="任务队列" description="状态、文件名和下载操作集中展示。" />
                <Button size="sm" variant="secondary"><RefreshCw className="h-4 w-4" />刷新</Button>
              </div>
              <div className="overflow-x-auto">
                <div className="min-w-[360px]">
                  <RecentUserTasks />
                </div>
              </div>
              <DocumentTaskCreator conversionType="Word 转 PDF" />
              <div className="mt-5 flex justify-end">
                <Button variant="secondary"><Download className="h-4 w-4" />下载结果</Button>
              </div>
            </div>
            <div className="sidebar-card">
              <SectionHeading title="最近记录" />
              <p className="text-sm leading-7 text-muted">完成转换后，最近记录会显示真实任务名称、状态和时间。</p>
            </div>
            <div className="sidebar-card">
              <SectionHeading title="使用提示" />
              <p className="text-sm leading-7 text-muted">转换在服务端完成。大文件需要更长时间；复杂排版建议先检查原文件结构。</p>
            </div>
          </aside>
        </section>
      </PageShell>
      <SiteFooter />
    </>
  );
}
