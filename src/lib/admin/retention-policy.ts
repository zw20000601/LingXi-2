import type { AuditLog, Prisma, RetentionPolicy } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/db";

export const DEFAULT_RETENTION_POLICY_NAME = "default";

export const retentionPolicyInputSchema = z.object({
  successOutputRetentionDays: z.number().int().min(1).max(365),
  failedOutputRetentionDays: z.number().int().min(1).max(180),
  tmpRetentionHours: z.number().int().min(1).max(168),
  staleProcessingHours: z.number().int().min(1).max(168),
  maxDryRunLimit: z.number().int().min(10).max(1000),
  maxExportLimit: z.number().int().min(10).max(5000),
});

export type RetentionPolicyValues = z.infer<typeof retentionPolicyInputSchema>;

export type SerializedRetentionPolicy = RetentionPolicyValues & {
  id: string | null;
  name: string;
  isActive: boolean;
  updatedByUserId: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export function getDefaultRetentionPolicyValues(): RetentionPolicyValues {
  return {
    successOutputRetentionDays: 30,
    failedOutputRetentionDays: 7,
    tmpRetentionHours: 24,
    staleProcessingHours: 24,
    maxDryRunLimit: 200,
    maxExportLimit: 1000,
  };
}

export function serializeRetentionPolicy(policy: RetentionPolicy | null): SerializedRetentionPolicy {
  const fallback = getDefaultRetentionPolicyValues();
  if (!policy) {
    return {
      id: null,
      name: DEFAULT_RETENTION_POLICY_NAME,
      isActive: true,
      updatedByUserId: null,
      createdAt: null,
      updatedAt: null,
      ...fallback,
    };
  }
  return {
    id: policy.id,
    name: policy.name,
    successOutputRetentionDays: policy.successOutputRetentionDays,
    failedOutputRetentionDays: policy.failedOutputRetentionDays,
    tmpRetentionHours: policy.tmpRetentionHours,
    staleProcessingHours: policy.staleProcessingHours,
    maxDryRunLimit: policy.maxDryRunLimit,
    maxExportLimit: policy.maxExportLimit,
    isActive: policy.isActive,
    updatedByUserId: policy.updatedByUserId,
    createdAt: policy.createdAt,
    updatedAt: policy.updatedAt,
  };
}

export function validateRetentionPolicyInput(input: unknown) {
  return retentionPolicyInputSchema.safeParse(input);
}

export async function ensureDefaultRetentionPolicy() {
  const defaults = getDefaultRetentionPolicyValues();
  return prisma.retentionPolicy.upsert({
    where: { name: DEFAULT_RETENTION_POLICY_NAME },
    update: { isActive: true },
    create: {
      name: DEFAULT_RETENTION_POLICY_NAME,
      ...defaults,
      isActive: true,
    },
  });
}

export async function getActiveRetentionPolicy() {
  try {
    const policy = await prisma.retentionPolicy.findFirst({
      where: { name: DEFAULT_RETENTION_POLICY_NAME, isActive: true },
    });
    return serializeRetentionPolicy(policy);
  } catch {
    return serializeRetentionPolicy(null);
  }
}

function policyValues(policy: SerializedRetentionPolicy): RetentionPolicyValues {
  return {
    successOutputRetentionDays: policy.successOutputRetentionDays,
    failedOutputRetentionDays: policy.failedOutputRetentionDays,
    tmpRetentionHours: policy.tmpRetentionHours,
    staleProcessingHours: policy.staleProcessingHours,
    maxDryRunLimit: policy.maxDryRunLimit,
    maxExportLimit: policy.maxExportLimit,
  };
}

function changedFields(oldPolicy: RetentionPolicyValues, newPolicy: RetentionPolicyValues) {
  return Object.keys(newPolicy).filter((key) => oldPolicy[key as keyof RetentionPolicyValues] !== newPolicy[key as keyof RetentionPolicyValues]);
}

function sanitizePolicyMetadataValue(value: unknown) {
  const fallback = getDefaultRetentionPolicyValues();
  if (!value || typeof value !== "object" || Array.isArray(value)) return fallback;
  const source = value as Record<string, unknown>;
  return {
    successOutputRetentionDays: typeof source.successOutputRetentionDays === "number" ? source.successOutputRetentionDays : fallback.successOutputRetentionDays,
    failedOutputRetentionDays: typeof source.failedOutputRetentionDays === "number" ? source.failedOutputRetentionDays : fallback.failedOutputRetentionDays,
    tmpRetentionHours: typeof source.tmpRetentionHours === "number" ? source.tmpRetentionHours : fallback.tmpRetentionHours,
    staleProcessingHours: typeof source.staleProcessingHours === "number" ? source.staleProcessingHours : fallback.staleProcessingHours,
    maxDryRunLimit: typeof source.maxDryRunLimit === "number" ? source.maxDryRunLimit : fallback.maxDryRunLimit,
    maxExportLimit: typeof source.maxExportLimit === "number" ? source.maxExportLimit : fallback.maxExportLimit,
  };
}

function sanitizeChangedFields(value: unknown, oldPolicy: RetentionPolicyValues, newPolicy: RetentionPolicyValues) {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string" && item in oldPolicy);
  }
  return changedFields(oldPolicy, newPolicy);
}

export function serializeRetentionPolicyAuditLog(log: AuditLog) {
  const metadata = log.metadata && typeof log.metadata === "object" && !Array.isArray(log.metadata) ? (log.metadata as Record<string, unknown>) : {};
  const oldPolicy = sanitizePolicyMetadataValue(metadata.oldPolicy);
  const newPolicy = sanitizePolicyMetadataValue(metadata.newPolicy);
  return {
    id: log.id,
    actorEmail: log.actorEmail,
    action: log.action,
    createdAt: log.createdAt,
    changedFields: sanitizeChangedFields(metadata.changedFields, oldPolicy, newPolicy),
    oldPolicy,
    newPolicy,
  };
}

export async function listRetentionPolicyHistory(input: {
  page?: number;
  pageSize?: number;
  actorEmail?: string;
  dateFrom?: Date;
  dateTo?: Date;
}) {
  const page = Math.max(input.page ?? 1, 1);
  const pageSize = Math.min(Math.max(input.pageSize ?? 10, 1), 50);
  const where: Prisma.AuditLogWhereInput = {
    action: "RETENTION_POLICY_UPDATED",
    ...(input.actorEmail ? { actorEmail: { contains: input.actorEmail, mode: "insensitive" } } : {}),
    ...(input.dateFrom || input.dateTo
      ? {
          createdAt: {
            ...(input.dateFrom ? { gte: input.dateFrom } : {}),
            ...(input.dateTo ? { lte: input.dateTo } : {}),
          },
        }
      : {}),
  };
  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.auditLog.count({ where }),
  ]);
  return {
    items: logs.map(serializeRetentionPolicyAuditLog),
    pagination: {
      page,
      pageSize,
      total,
      pageCount: Math.max(Math.ceil(total / pageSize), 1),
    },
  };
}

export async function updateActiveRetentionPolicy(input: RetentionPolicyValues, actor: { id: string; email: string }, meta?: { ip?: string; userAgent?: string }) {
  const oldPolicy = serializeRetentionPolicy(await prisma.retentionPolicy.findFirst({ where: { name: DEFAULT_RETENTION_POLICY_NAME, isActive: true } }));
  const nextPolicy = await prisma.retentionPolicy.upsert({
    where: { name: DEFAULT_RETENTION_POLICY_NAME },
    update: {
      ...input,
      isActive: true,
      updatedByUserId: actor.id,
    },
    create: {
      name: DEFAULT_RETENTION_POLICY_NAME,
      ...input,
      isActive: true,
      updatedByUserId: actor.id,
    },
  });
  const serialized = serializeRetentionPolicy(nextPolicy);
  const oldValues = policyValues(oldPolicy);
  const newValues = policyValues(serialized);

  await writeAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "RETENTION_POLICY_UPDATED",
    targetType: "RetentionPolicy",
    targetId: nextPolicy.id,
    ip: meta?.ip,
    userAgent: meta?.userAgent,
    metadata: {
      oldPolicy: oldValues,
      newPolicy: newValues,
      changedFields: changedFields(oldValues, newValues),
    } satisfies Prisma.InputJsonObject,
  });

  return serialized;
}
