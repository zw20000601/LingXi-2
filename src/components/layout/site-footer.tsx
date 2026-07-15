import Link from "next/link";
import { siteConfig } from "@/config/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-[1360px] gap-8 px-4 py-9 text-sm text-muted lg:grid-cols-[1.35fr_1fr_1fr_1fr_1.15fr] lg:px-8">
        <div>
          <div className="flex items-center gap-3">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-base font-black text-white">L</span>
            <p className="font-bold text-ink">{siteConfig.name}</p>
          </div>
          <p className="mt-4 max-w-[230px] leading-6">集视频处理、文档转换与 PPT 工具于一体的在线效率工具平台。</p>
          <p className="mt-5 text-xs text-muted">© 2026 灵析 Lingxi. 保留所有权利。</p>
        </div>
        <div className="space-y-2">
          <p className="font-bold text-ink">工具链接</p>
          <Link href="/tools" className="block hover:text-accent">工具汇总</Link>
          <Link href="/tools/video" className="block hover:text-accent">视频工具</Link>
          <Link href="/tools/document" className="block hover:text-accent">文档转换</Link>
          <Link href="/tools/ppt" className="block hover:text-accent">PPT 工具</Link>
        </div>
        <div className="space-y-2">
          <p className="font-bold text-ink">帮助中心</p>
          <Link href="/tools" className="block hover:text-accent">使用帮助</Link>
          <Link href="/tools" className="block hover:text-accent">常见问题</Link>
          <Link href="/tools/document" className="block hover:text-accent">额度说明</Link>
          <Link href="/tools" className="block hover:text-accent">更新日志</Link>
        </div>
        <div className="space-y-2">
          <p className="font-bold text-ink">关于我们</p>
          <Link href="/" className="block hover:text-accent">关于灵析</Link>
          <Link href="/" className="block hover:text-accent">联系我们</Link>
          <Link href="/" className="block hover:text-accent">加入我们</Link>
          <Link href="/" className="block hover:text-accent">用户协议</Link>
        </div>
        <div className="flex items-start gap-4">
          <div className="grid h-20 w-20 shrink-0 place-items-center border border-line bg-wash text-center text-[10px] font-bold leading-4 text-subtle">
            关注信息<br />占位区域
          </div>
          <div className="pt-1">
            <p className="font-bold text-ink">关注我们</p>
            <p className="mt-2 text-xs leading-5">获取最新功能与优惠信息</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
