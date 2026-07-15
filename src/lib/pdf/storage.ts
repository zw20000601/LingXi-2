import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { sanitizeFileName } from "@/lib/upload-security";

const storageRoot = path.join(process.cwd(), "storage");
const dirs = {
  uploads: path.join(storageRoot, "uploads"),
  outputs: path.join(storageRoot, "outputs"),
  tmp: path.join(storageRoot, "tmp"),
};

export async function ensureStorageDirs() {
  await Promise.all(Object.values(dirs).map((dir) => fs.mkdir(dir, { recursive: true })));
}

export function createStoredFileName(originalName: string, extension = "pdf") {
  const base = sanitizeFileName(originalName).replace(/\.[^.]+$/, "");
  return `${Date.now()}-${randomUUID()}-${base}.${extension}`;
}

export function toStorageRelative(kind: "uploads" | "outputs" | "tmp", fileName: string) {
  return `${kind}/${fileName}`;
}

export function resolveStoragePath(relativePath: string) {
  const resolved = path.resolve(storageRoot, relativePath);
  if (!resolved.startsWith(path.resolve(storageRoot))) {
    throw new Error("INVALID_STORAGE_PATH");
  }
  return resolved;
}

export async function saveStorageFile(kind: "uploads" | "outputs" | "tmp", fileName: string, bytes: Uint8Array) {
  await ensureStorageDirs();
  const relativePath = toStorageRelative(kind, fileName);
  const fullPath = resolveStoragePath(relativePath);
  await fs.writeFile(fullPath, bytes);
  return { relativePath, fullPath };
}

export async function readStorageFile(relativePath: string) {
  const fullPath = resolveStoragePath(relativePath);
  const bytes = await fs.readFile(fullPath);
  return { bytes, fullPath };
}
