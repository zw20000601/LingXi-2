import { promises as fs } from "fs";
import path from "path";
import { Prisma, TaskStatus, ToolTaskFileKind, ToolTaskFileStatus } from "@prisma/client";
import { getActiveRetentionPolicy, getDefaultRetentionPolicyValues, type RetentionPolicyValues } from "@/lib/admin/retention-policy";
import { prisma } from "@/lib/db";

const storageRoot = path.resolve(process.cwd(), "storage");
const allowedStorageDirs = ["uploads", "outputs", "tmp"] as const;

export type RetentionReasonCode =
  | "REVIEW_REQUESTED"
  | "SUCCESS_OUTPUT_EXPIRED"
  | "FAILED_OUTPUT_EXPIRED"
  | "TMP_EXPIRED"
  | "STALE_PROCESSING_TASK"
  | "MISSING_ON_DISK"
  | "ORPHAN_ON_DISK";

export type RetentionRiskLevel = "LOW" | "MEDIUM" | "HIGH";

export function getDefaultRetentionPolicy() {
  return getDefaultRetentionPolicyValues();
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function toSafeStoragePath(value: string | null | undefined) {
  if (!value) return null;
  const normalized = value.replace(/\\/g, "/").replace(/^\/+/, "");
  if (path.isAbsolute(value) || normalized.includes("..")) return "[unsafe-path-hidden]";
  return normalized;
}

async function safeFileExists(relativePath: string) {
  const normalized = toSafeStoragePath(relativePath);
  if (!normalized || normalized === "[unsafe-path-hidden]") return false;
  try {
    const resolved = path.resolve(storageRoot, normalized);
    if (!resolved.startsWith(storageRoot + path.sep)) return false;
    await fs.access(resolved);
    return true;
  } catch {
    return false;
  }
}

function ageDays(date: Date, now: Date) {
  return Math.max(0, Math.floor((now.getTime() - date.getTime()) / 86400000));
}

function ageHours(date: Date, now: Date) {
  return Math.max(0, Math.floor((now.getTime() - date.getTime()) / 3600000));
}

function reasonText(reasonCode: RetentionReasonCode) {
  const labels: Record<RetentionReasonCode, string> = {
    REVIEW_REQUESTED: "Admin marked this file for cleanup review.",
    SUCCESS_OUTPUT_EXPIRED: "Successful output exceeded retention window.",
    FAILED_OUTPUT_EXPIRED: "Failed task output exceeded retention window.",
    TMP_EXPIRED: "Temporary file exceeded retention window.",
    STALE_PROCESSING_TASK: "Task has stayed pending or processing too long.",
    MISSING_ON_DISK: "Database record exists, but physical file is missing.",
    ORPHAN_ON_DISK: "Physical file exists without ToolTaskFile record.",
  };
  return labels[reasonCode];
}

type RetentionFile = Awaited<ReturnType<typeof loadRetentionFiles>>[number];

type RetentionCandidate = Awaited<ReturnType<typeof toCandidate>>;

async function loadRetentionFiles() {
  return prisma.toolTaskFile.findMany({
    orderBy: { createdAt: "desc" },
    take: 1000,
    include: {
      task: {
        select: {
          id: true,
          status: true,
          toolType: true,
          taskName: true,
          createdAt: true,
          completedAt: true,
        },
      },
    },
  });
}

async function toCandidate(file: RetentionFile, reasonCode: RetentionReasonCode, riskLevel: RetentionRiskLevel, now: Date) {
  const fileExists = await safeFileExists(file.path);
  return {
    fileId: file.id,
    taskId: file.taskId,
    taskType: file.task.toolType,
    taskStatus: file.task.status,
    kind: file.kind,
    safeName: file.safeName,
    size: file.size,
    sizeLabel: formatBytes(file.size),
    governanceStatus: file.governanceStatus,
    createdAt: file.createdAt,
    ageDays: ageDays(file.createdAt, now),
    reasonCode,
    reasonText: reasonText(reasonCode),
    riskLevel,
    fileExists,
    wouldDelete: reasonCode !== "MISSING_ON_DISK" && reasonCode !== "STALE_PROCESSING_TASK",
    storagePath: toSafeStoragePath(file.path),
  };
}

async function classifyTaskFileRetentionCandidate(file: RetentionFile, now: Date, policy: RetentionPolicyValues) {
  const candidates: RetentionCandidate[] = [];
  const anomalies: RetentionCandidate[] = [];
  const exists = await safeFileExists(file.path);

  if (file.governanceStatus === "DELETED") return { candidates, anomalies };
  if (!exists) {
    anomalies.push(await toCandidate(file, "MISSING_ON_DISK", "MEDIUM", now));
  }
  if (file.governanceStatus === "REVIEW_REQUESTED") {
    candidates.push(await toCandidate(file, "REVIEW_REQUESTED", "LOW", now));
  }
  if (file.kind === "OUTPUT" && file.task.status === TaskStatus.SUCCESS && ageDays(file.createdAt, now) >= policy.successOutputRetentionDays) {
    candidates.push(await toCandidate(file, "SUCCESS_OUTPUT_EXPIRED", "MEDIUM", now));
  }
  if (file.kind === "OUTPUT" && file.task.status === TaskStatus.FAILED && ageDays(file.createdAt, now) >= policy.failedOutputRetentionDays) {
    candidates.push(await toCandidate(file, "FAILED_OUTPUT_EXPIRED", "LOW", now));
  }
  if ((file.task.status === TaskStatus.PENDING || file.task.status === TaskStatus.PROCESSING) && ageHours(file.task.createdAt, now) >= policy.staleProcessingHours) {
    anomalies.push(await toCandidate(file, "STALE_PROCESSING_TASK", "HIGH", now));
  }
  return { candidates, anomalies };
}

async function scanStorageForOrphans(dbPaths: Set<string>, now: Date, policy: RetentionPolicyValues) {
  const anomalies = [];
  const candidates = [];

  for (const dir of allowedStorageDirs) {
    const fullDir = path.join(storageRoot, dir);
    let entries: Array<import("fs").Dirent> = [];
    try {
      entries = await fs.readdir(fullDir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const relativePath = `${dir}/${entry.name}`;
      if (dbPaths.has(relativePath)) continue;
      const stat = await fs.stat(path.join(fullDir, entry.name));
      const item = {
        fileId: null,
        taskId: null,
        taskType: null,
        taskStatus: null,
        kind: dir === "outputs" ? "OUTPUT" : "INPUT",
        safeName: entry.name,
        size: stat.size,
        sizeLabel: formatBytes(stat.size),
        governanceStatus: null,
        createdAt: stat.mtime,
        ageDays: ageDays(stat.mtime, now),
        reasonCode: "ORPHAN_ON_DISK" as const,
        reasonText: reasonText("ORPHAN_ON_DISK"),
        riskLevel: "HIGH" as const,
        fileExists: true,
        wouldDelete: false,
        storagePath: relativePath,
      };
      anomalies.push(item);
      if (dir === "tmp" && ageHours(stat.mtime, now) >= policy.tmpRetentionHours) {
        candidates.push({
          ...item,
          reasonCode: "TMP_EXPIRED" as const,
          reasonText: reasonText("TMP_EXPIRED"),
          riskLevel: "LOW" as const,
          wouldDelete: true,
        });
      }
    }
  }
  return { anomalies, candidates };
}

function applyCandidateFilters<T extends { reasonCode: RetentionReasonCode; riskLevel: RetentionRiskLevel; governanceStatus: ToolTaskFileStatus | null; kind: ToolTaskFileKind | string | null }>(
  items: T[],
  params: URLSearchParams,
) {
  const reasonCode = params.get("reasonCode");
  const riskLevel = params.get("riskLevel");
  const governanceStatus = params.get("governanceStatus");
  const kind = params.get("kind");
  return items.filter((item) => {
    if (reasonCode && item.reasonCode !== reasonCode) return false;
    if (riskLevel && item.riskLevel !== riskLevel) return false;
    if (governanceStatus && item.governanceStatus !== governanceStatus) return false;
    if (kind && item.kind !== kind) return false;
    return true;
  });
}

export async function buildRetentionDryRunReport(options = new URLSearchParams(), maxLimitOverride?: number, defaultLimit = 50) {
  const now = new Date();
  const policy = await getActiveRetentionPolicy();
  const requestedLimit = Number(options.get("limit") ?? defaultLimit);
  const maxLimit = maxLimitOverride ?? policy.maxDryRunLimit;
  const limit = Math.min(Math.max(Number.isFinite(requestedLimit) ? requestedLimit : defaultLimit, 1), maxLimit);
  const files = await loadRetentionFiles();
  const dbPaths = new Set(files.map((file) => toSafeStoragePath(file.path)).filter((value): value is string => Boolean(value) && value !== "[unsafe-path-hidden]"));

  const classified = await Promise.all(files.map((file) => classifyTaskFileRetentionCandidate(file, now, policy)));
  const fileCandidates = classified.flatMap((item) => item.candidates);
  const fileAnomalies = classified.flatMap((item) => item.anomalies);
  const orphanScan = await scanStorageForOrphans(dbPaths, now, policy);

  const allCandidates = [...fileCandidates, ...orphanScan.candidates];
  const allAnomalies = [...fileAnomalies, ...orphanScan.anomalies];
  const filteredCandidates = applyCandidateFilters(allCandidates, options);

  const activeFileCount = files.filter((file) => file.governanceStatus === "ACTIVE").length;
  const reviewRequestedCount = files.filter((file) => file.governanceStatus === "REVIEW_REQUESTED").length;
  const deletedRecordCount = files.filter((file) => file.governanceStatus === "DELETED").length;
  const missingOnDiskCount = allAnomalies.filter((item) => item.reasonCode === "MISSING_ON_DISK").length;
  const orphanOnDiskCount = allAnomalies.filter((item) => item.reasonCode === "ORPHAN_ON_DISK").length;
  const suspiciousTaskFileCount = allAnomalies.filter((item) => item.reasonCode === "STALE_PROCESSING_TASK").length;
  const totalCandidateBytes = allCandidates.reduce((sum, item) => sum + (item.wouldDelete ? item.size : 0), 0);

  return {
    generatedAt: now,
    summary: {
      candidateCount: allCandidates.length,
      totalCandidateBytes,
      totalCandidateSize: formatBytes(totalCandidateBytes),
      activeFileCount,
      reviewRequestedCount,
      deletedRecordCount,
      missingOnDiskCount,
      orphanOnDiskCount,
      suspiciousTaskFileCount,
    },
    policy,
    candidates: filteredCandidates.slice(0, limit),
    anomalies: allAnomalies.slice(0, limit),
  };
}

export function retentionAuditMetadata(report: Awaited<ReturnType<typeof buildRetentionDryRunReport>>) {
  return {
    candidateCount: report.summary.candidateCount,
    totalCandidateBytes: report.summary.totalCandidateBytes,
    missingOnDiskCount: report.summary.missingOnDiskCount,
    orphanOnDiskCount: report.summary.orphanOnDiskCount,
    suspiciousTaskFileCount: report.summary.suspiciousTaskFileCount,
  } satisfies Prisma.InputJsonObject;
}

export function retentionExportAuditMetadata(report: Awaited<ReturnType<typeof buildRetentionDryRunReport>>, params: URLSearchParams) {
  return {
    ...retentionAuditMetadata(report),
    limit: params.get("limit") ?? null,
    filters: {
      reasonCode: params.get("reasonCode"),
      riskLevel: params.get("riskLevel"),
      governanceStatus: params.get("governanceStatus"),
      kind: params.get("kind"),
    },
  } satisfies Prisma.InputJsonObject;
}

export function escapeCsvCell(value: unknown) {
  if (value === null || value === undefined) return "";
  let text = value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

const retentionCsvHeaders = [
  "generatedAt",
  "fileId",
  "taskId",
  "taskType",
  "taskStatus",
  "kind",
  "safeName",
  "size",
  "governanceStatus",
  "createdAt",
  "ageDays",
  "reasonCode",
  "reasonText",
  "riskLevel",
  "fileExists",
  "wouldDelete",
  "note",
] as const;

export function buildRetentionDryRunCsv(report: Awaited<ReturnType<typeof buildRetentionDryRunReport>>) {
  const rows = report.candidates.map((item) => ({
    generatedAt: report.generatedAt,
    fileId: item.fileId,
    taskId: item.taskId,
    taskType: item.taskType,
    taskStatus: item.taskStatus,
    kind: item.kind,
    safeName: item.safeName,
    size: item.size,
    governanceStatus: item.governanceStatus,
    createdAt: item.createdAt,
    ageDays: item.ageDays,
    reasonCode: item.reasonCode,
    reasonText: item.reasonText,
    riskLevel: item.riskLevel,
    fileExists: item.fileExists,
    wouldDelete: item.wouldDelete,
    note: "dry-run only; no files were deleted",
  }));

  const csvLines = [
    retentionCsvHeaders.join(","),
    ...rows.map((row) => retentionCsvHeaders.map((header) => escapeCsvCell(row[header])).join(",")),
  ];
  return `\uFEFF${csvLines.join("\r\n")}\r\n`;
}

export function buildRetentionCsvFilename(now = new Date()) {
  const stamp = now
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z")
    .replace("T", "-");
  return `lingxi-retention-dry-run-${stamp}.csv`;
}
