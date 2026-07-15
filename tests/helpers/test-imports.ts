export async function importQuotaModule() {
  return import("@/lib/quota");
}

export async function importTaskStatusModule() {
  return import("@/lib/task-status");
}
