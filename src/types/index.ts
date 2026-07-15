import type { LucideIcon } from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
};

export type ToolStatus = "available" | "reserved";

export type Tool = {
  id: string;
  name: string;
  category: string;
  description: string;
  tags: string[];
  hot?: boolean;
  usage: number;
  href: string;
  status: ToolStatus;
  icon: LucideIcon;
};

export type TaskStatus = "pending" | "processing" | "success" | "failed";

export type Task = {
  id: string;
  name: string;
  type: string;
  status: TaskStatus;
  time: string;
  owner?: string;
};

export type User = {
  id: string;
  name: string;
  email: string;
  plan: string;
  credits: number;
  joinedAt: string;
  lastLogin: string;
  status: "正常" | "冻结";
};
