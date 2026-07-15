import {
  Bot,
  FileArchive,
  FileImage,
  FileText,
  FileType2,
  Film,
  Image,
  Presentation,
  Scissors,
  Sparkles,
} from "lucide-react";
import type { Task, Tool, User } from "@/types";

export const toolCategories = ["全部", "视频工具", "文档转换", "PPT 工具", "PDF 工具", "图片工具", "AI 文案"];

export const tools: Tool[] = [
  {
    id: "video-meta",
    name: "视频信息提取",
    category: "视频工具",
    description: "输入合规公开视频链接，提取标题、封面、时长和文案结构。",
    tags: ["可用", "热门"],
    hot: true,
    usage: 12854,
    href: "/tools/video",
    status: "available",
    icon: Film,
  },
  {
    id: "word-pdf",
    name: "Word 转 PDF",
    category: "文档转换",
    description: "保留常见版式，适合论文、合同、简历等文档转存。",
    tags: ["可用"],
    hot: true,
    usage: 98231,
    href: "/tools/document",
    status: "available",
    icon: FileText,
  },
  {
    id: "ppt-pdf",
    name: "PPT 转 PDF",
    category: "PPT 工具",
    description: "快速生成便于分享和归档的演示文稿版本。",
    tags: ["可用"],
    hot: true,
    usage: 76543,
    href: "/tools/ppt",
    status: "available",
    icon: Presentation,
  },
  {
    id: "pdf-merge",
    name: "PDF 合并",
    category: "PDF 工具",
    description: "把多个 PDF 文件合并为一个有序文件，便于统一管理。",
    tags: ["可用"],
    usage: 65982,
    href: "/tools/document",
    status: "available",
    icon: FileArchive,
  },
  {
    id: "pdf-split",
    name: "PDF 拆分",
    category: "PDF 工具",
    description: "按页码范围拆分 PDF，输出受保护下载结果。",
    tags: ["可用"],
    usage: 43210,
    href: "/tools/document",
    status: "available",
    icon: Scissors,
  },
  {
    id: "pdf-image",
    name: "PDF 转图片",
    category: "PDF 工具",
    description: "按页导出 JPG、PNG 等图片，适合课件和素材整理。",
    tags: ["开发中"],
    usage: 38776,
    href: "/tools/document",
    status: "reserved",
    icon: FileImage,
  },
  {
    id: "ppt-image",
    name: "PPT 转图片",
    category: "PPT 工具",
    description: "将 PPT 幻灯片转换为图片格式，便于分享。",
    tags: ["开发中"],
    usage: 29514,
    href: "/tools/ppt",
    status: "reserved",
    icon: Image,
  },
  {
    id: "ppt-compress",
    name: "PPT 压缩",
    category: "PPT 工具",
    description: "减少 PPT 文件体积，便于存储与分享。",
    tags: ["开发中"],
    usage: 22689,
    href: "/tools/ppt",
    status: "reserved",
    icon: FileArchive,
  },
  {
    id: "ppt-template",
    name: "模板提取",
    category: "PPT 工具",
    description: "从 PPT 中提取模板、主题和版式，便于复用。",
    tags: ["开发中"],
    usage: 18374,
    href: "/tools/ppt",
    status: "reserved",
    icon: Scissors,
  },
  {
    id: "ppt-outline",
    name: "PPT 大纲生成",
    category: "PPT 工具",
    description: "从演示文稿中提取页面结构和讲稿提纲。",
    tags: ["开发中", "会员"],
    usage: 15902,
    href: "/tools/ppt",
    status: "reserved",
    icon: Sparkles,
  },
  {
    id: "image-tools",
    name: "图片工具箱",
    category: "图片工具",
    description: "压缩、裁剪、格式转换等轻量图片能力预留。",
    tags: ["预留"],
    usage: 0,
    href: "/tools",
    status: "reserved",
    icon: Image,
  },
  {
    id: "ai-copy",
    name: "AI 文案助手",
    category: "AI 文案",
    description: "标题改写、摘要生成、内容大纲等能力预留。",
    tags: ["预留", "AI"],
    usage: 0,
    href: "/tools",
    status: "reserved",
    icon: Bot,
  },
];

export const popularTools = tools.filter((tool) => tool.hot);

export const recentTasks: Task[] = [
  { id: "T-1048", name: "AI 智能基础入门", type: "视频信息提取", status: "processing", time: "今天 10:24", owner: "林同学" },
  { id: "T-1047", name: "产品需求文档 v1.2.docx", type: "Word 转 PDF", status: "success", time: "今天 09:47", owner: "Mia" },
  { id: "T-1046", name: "产品介绍 PPT 转 PDF", type: "PPT 转 PDF", status: "success", time: "今天 09:15", owner: "Chen" },
  { id: "T-1045", name: "资料压缩打包", type: "压缩工具", status: "failed", time: "今天 08:41", owner: "Ops" },
  { id: "T-1044", name: "论文查重报告导出", type: "文档转换", status: "success", time: "昨天 22:18", owner: "Lin" },
];

export const usageRecords = [
  { tool: "视频信息提取", detail: "提取标题、封面、文案", time: "今天 09:42", status: "完成" },
  { tool: "Word 转 PDF", detail: "毕业论文初稿.docx", time: "昨天 18:10", status: "完成" },
  { tool: "PPT 转 PDF", detail: "季度汇报.pptx", time: "周一 14:25", status: "完成" },
];

export const dashboardStats = [
  { label: "会员状态", value: "Pro 体验", note: "剩余 18 天" },
  { label: "剩余次数", value: "126", note: "本月可用额度" },
  { label: "今日使用", value: "7", note: "视频 2，文档 5" },
];

export const adminStats = [
  { label: "今日访问", value: "3,842", delta: "+12%" },
  { label: "今日使用次数", value: "916", delta: "+8%" },
  { label: "注册用户", value: "12,480", delta: "+126" },
  { label: "API 调用次数", value: "6,421", delta: "+5%" },
  { label: "失败任务数", value: "23", delta: "-4%" },
];

export const users: User[] = [
  { id: "U001", name: "林同学", email: "lin@example.com", plan: "Pro", credits: 126, joinedAt: "2026-06-18", lastLogin: "2026-07-06 09:20", status: "正常" },
  { id: "U002", name: "Mia", email: "mia@example.com", plan: "Free", credits: 12, joinedAt: "2026-06-25", lastLogin: "2026-07-05 22:14", status: "正常" },
  { id: "U003", name: "Chen", email: "chen@example.com", plan: "Team", credits: 420, joinedAt: "2026-05-30", lastLogin: "2026-07-06 08:44", status: "正常" },
  { id: "U004", name: "Ops", email: "ops@example.com", plan: "Free", credits: 0, joinedAt: "2026-05-02", lastLogin: "2026-06-30 11:08", status: "冻结" },
];

export const cards = [
  { code: "LX-PRO-8H2K", status: "未使用", value: "100 次", expiresAt: "2026-12-31", user: "-", createdAt: "2026-07-01" },
  { code: "LX-TEAM-29QA", status: "已使用", value: "500 次", expiresAt: "2026-12-31", user: "Chen", createdAt: "2026-06-22" },
  { code: "LX-TRIAL-7P1S", status: "过期", value: "20 次", expiresAt: "2026-06-30", user: "-", createdAt: "2026-05-30" },
];

export const announcements = [
  { title: "文档转换队列维护通知", status: "已发布", publishedAt: "2026-07-05 20:00" },
  { title: "PPT 工具体验额度调整", status: "草稿", publishedAt: "-" },
  { title: "新增 PDF 合并能力", status: "已发布", publishedAt: "2026-06-28 10:30" },
];

export const apiConfigs = [
  { name: "视频解析 API", enabled: true, priority: 1, key: "************A19F" },
  { name: "文档转换 API", enabled: true, priority: 2, key: "************B42C" },
  { name: "OCR API", enabled: false, priority: 3, key: "未配置" },
  { name: "转写 API", enabled: false, priority: 4, key: "未配置" },
];

export const documentTypes = [
  "Word 转 PDF",
  "Excel 转 PDF",
  "HTML 转 PDF",
  "Markdown 转 PDF",
  "图片转 PDF",
  "PDF 合并",
  "PDF 拆分",
  "PDF 页面提取",
  "PDF 删除页面",
  "PDF 压缩",
  "PDF 旋转",
  "PDF 水印",
  "URL 转 PDF",
];

export const pptFeatures = [
  { name: "PPT 转 PDF", icon: FileType2, active: true },
  { name: "PPT 转图片", icon: FileImage, active: false },
  { name: "PPT 压缩", icon: FileArchive, active: false },
  { name: "模板提取", icon: Scissors, active: false },
  { name: "页面拆分", icon: Presentation, active: false },
  { name: "内容大纲生成", icon: Sparkles, active: false },
  { name: "封面生成", icon: Bot, active: false },
];
