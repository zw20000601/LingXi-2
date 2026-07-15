import type { NavItem } from "@/types";

export const siteNav: NavItem[] = [
  { title: "首页", href: "/" },
  { title: "工具汇总", href: "/tools" },
  { title: "视频工具", href: "/tools/video" },
  { title: "文档转换", href: "/tools/document" },
  { title: "PPT 工具", href: "/tools/ppt" },
  { title: "个人中心", href: "/dashboard" },
];

export const adminNav: NavItem[] = [
  { title: "数据", href: "/admin" },
  { title: "卡密", href: "/admin/cards" },
  { title: "用户", href: "/admin/users" },
  { title: "API 配置", href: "/admin/api-config" },
  { title: "公告", href: "/admin/announcements" },
];
