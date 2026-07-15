import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "灵析 Lingxi",
  description: "一个入口，解决视频、文档与 PPT 处理需求。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
