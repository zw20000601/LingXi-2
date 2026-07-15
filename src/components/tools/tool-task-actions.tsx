"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";
import { createIdempotencyKey } from "@/lib/idempotency-key";

type ToolTaskResult = {
  task: {
    id: string;
    taskName: string;
    status: string;
    costQuota: number;
  };
  quota: {
    remainingQuota: number;
  };
};

function TaskFeedback({
  error,
  success,
}: {
  error: string;
  success: ToolTaskResult | null;
}) {
  if (error) {
    return (
      <div className="mt-4 rounded-lg border border-failure/20 bg-failure/10 px-3 py-3 text-sm font-medium text-failure">
        {error}
        {error.includes("登录") || error.includes("次数") ? (
          <div className="mt-2 flex gap-2">
            {error.includes("登录") ? <Link className="font-semibold underline" href="/login">去登录</Link> : null}
            {error.includes("次数") ? <Link className="font-semibold underline" href="/dashboard">去个人中心</Link> : null}
          </div>
        ) : null}
      </div>
    );
  }

  if (success) {
    return (
      <div className="mt-4 rounded-lg border border-success/20 bg-success/10 px-3 py-3 text-sm font-medium text-success">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          已创建任务：{success.task.taskName}
        </div>
        <p className="mt-1 text-xs">消耗 {success.task.costQuota} 次，剩余 {success.quota.remainingQuota} 次。</p>
      </div>
    );
  }

  return null;
}

async function createTask(payload: {
  toolType: "VIDEO" | "DOCUMENT" | "PPT";
  taskName: string;
  inputName?: string;
  inputUrl?: string;
  costQuota?: number;
}) {
  const idempotencyKey = createIdempotencyKey("tool");
  return apiFetch<ToolTaskResult>("/api/tool-tasks", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(payload),
  });
}

export function VideoTaskCreator() {
  const [inputUrl, setInputUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<ToolTaskResult | null>(null);

  async function submit() {
    setLoading(true);
    setError("");
    setSuccess(null);
    const result = await createTask({
      toolType: "VIDEO",
      taskName: "视频信息提取",
      inputUrl,
      costQuota: 1,
    });
    setLoading(false);
    if (!result.ok) {
      setError(result.status === 401 ? "请先登录后创建任务" : result.error.message);
      return;
    }
    setSuccess(result.data);
  }

  return (
    <>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <Input placeholder="粘贴合规公开视频链接，例如 https://example.com/video/..." value={inputUrl} onChange={(event) => setInputUrl(event.target.value)} />
        <Button onClick={submit} disabled={loading || !inputUrl}>{loading ? "创建中..." : "开始解析"}</Button>
      </div>
      <TaskFeedback error={error} success={success} />
    </>
  );
}

export function DocumentTaskCreator({ conversionType }: { conversionType: string }) {
  const [inputName, setInputName] = useState("示例文档.docx");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<ToolTaskResult | null>(null);

  async function submit() {
    setLoading(true);
    setError("");
    setSuccess(null);
    const result = await createTask({
      toolType: "DOCUMENT",
      taskName: conversionType,
      inputName,
      costQuota: 1,
    });
    setLoading(false);
    if (!result.ok) {
      setError(result.status === 401 ? "请先登录后创建任务" : result.error.message);
      return;
    }
    setSuccess(result.data);
  }

  return (
    <div className="mt-5 rounded-xl border border-line bg-wash p-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input value={inputName} onChange={(event) => setInputName(event.target.value)} placeholder="输入文件名" />
        <Button onClick={submit} disabled={loading || !inputName}>{loading ? "创建中..." : "开始转换"}</Button>
      </div>
      <TaskFeedback error={error} success={success} />
    </div>
  );
}

export function PptTaskCreator({
  taskName,
  disabled,
}: {
  taskName: string;
  disabled?: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<ToolTaskResult | null>(null);

  async function submit() {
    setLoading(true);
    setError("");
    setSuccess(null);
    const result = await createTask({
      toolType: "PPT",
      taskName,
      inputName: "演示文稿.pptx",
      costQuota: 2,
    });
    setLoading(false);
    if (!result.ok) {
      setError(result.status === 401 ? "请先登录后创建任务" : result.error.message);
      return;
    }
    setSuccess(result.data);
  }

  return (
    <div>
      <Button size="sm" variant="secondary" onClick={submit} disabled={loading || disabled}>
        {loading ? "创建中..." : disabled ? "预留" : "创建任务"}
      </Button>
      <TaskFeedback error={error} success={success} />
    </div>
  );
}
