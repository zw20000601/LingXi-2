import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().email("请输入正确邮箱"),
  password: z.string().min(8, "密码至少 8 位").max(72, "密码过长"),
  name: z.string().trim().min(1).max(40).optional(),
});

export const loginSchema = z.object({
  email: z.string().email("请输入正确邮箱"),
  password: z.string().min(1, "请输入密码").max(72, "密码过长"),
});

export const redeemCodeSchema = z.object({
  code: z.string().trim().min(4, "请输入卡密").max(80, "卡密过长"),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(2, "标题至少 2 个字符").max(80, "标题过长"),
  content: z.string().trim().min(2, "内容至少 2 个字符").max(2000, "内容过长"),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
});

export const toolTaskSchema = z.object({
  toolType: z.enum(["VIDEO", "DOCUMENT", "PPT", "PDF", "IMAGE", "AI_TEXT"]),
  taskName: z.string().trim().min(2, "任务名称至少 2 个字符").max(120, "任务名称过长"),
  inputName: z.string().trim().max(160, "输入名称过长").optional(),
  inputUrl: z.string().trim().url("请输入正确链接").max(500, "链接过长").optional(),
  costQuota: z.number().int().min(1).max(20).optional(),
  idempotencyKey: z.string().trim().regex(/^[a-zA-Z0-9_-]{12,80}$/, "幂等键格式不正确").optional(),
});

export const taskStatusSchema = z.object({
  status: z.enum(["PENDING", "PROCESSING", "SUCCESS", "FAILED"]),
  errorMessage: z.string().trim().max(500).optional(),
});
