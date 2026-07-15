import { promises as fs } from "fs";
import path from "path";
import { prisma } from "@/lib/db";
import { checkGotenbergHealth } from "@/lib/gotenberg/client";

const storageRoot = path.resolve(process.cwd(), "storage");

function configured(name: string) {
  return process.env[name]?.trim() ? "configured" : "missing";
}

async function checkDatabase() {
  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const versionRows = await prisma.$queryRaw<Array<{ version: string }>>`SHOW server_version`;
    const sizeRows = await prisma.$queryRaw<Array<{ size: string }>>`SELECT pg_size_pretty(pg_database_size(current_database())) AS size`;
    return { reachable: true, latencyMs: Date.now() - startedAt, type: "PostgreSQL", version: versionRows[0]?.version ?? "unknown", size: sizeRows[0]?.size ?? "unknown", lastBackup: "unavailable" };
  } catch {
    return { reachable: false, latencyMs: Date.now() - startedAt, type: "PostgreSQL", version: "unavailable", size: "unavailable", lastBackup: "unavailable" };
  }
}

async function checkStorage() {
  const directories = ["uploads", "outputs", "tmp"];
  const result = await Promise.all(directories.map(async (name) => {
    const dir = path.join(storageRoot, name);
    const probe = path.join(dir, `.health-${crypto.randomUUID()}`);
    try {
      await fs.mkdir(dir, { recursive: true });
      await fs.access(dir);
      await fs.writeFile(probe, "health");
      await fs.rm(probe, { force: true });
      return { name, accessible: true, writable: true };
    } catch {
      await fs.rm(probe, { force: true }).catch(() => null);
      return { name, accessible: false, writable: false };
    }
  }));
  return { accessible: result.every((item) => item.accessible), writable: result.every((item) => item.writable), directories: result };
}

async function checkDisk() {
  try {
    const stat = await fs.statfs(storageRoot);
    const freeBytes = Number(stat.bavail) * Number(stat.bsize);
    return { status: "available", freeBytes };
  } catch {
    return { status: "unsupported", freeBytes: null };
  }
}

export async function getSystemHealth() {
  const [database, gotenberg, storage, disk] = await Promise.all([checkDatabase(), checkGotenbergHealth(), checkStorage(), checkDisk()]);
  return {
    checkedAt: new Date().toISOString(),
    database,
    gotenberg,
    storage,
    environment: {
      DATABASE_URL: configured("DATABASE_URL"),
      SESSION_SECRET: configured("SESSION_SECRET"),
      GOTENBERG_URL: configured("GOTENBERG_URL"),
      GOTENBERG_ENABLED: configured("GOTENBERG_ENABLED"),
      COOKIE_SECURE: configured("COOKIE_SECURE"),
    },
    disk,
  };
}
