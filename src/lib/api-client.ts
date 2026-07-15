export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string }; status: number };

export async function apiFetch<T>(input: string, init?: RequestInit): Promise<ApiResult<T>> {
  const response = await fetch(input, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.ok) {
    return {
      ok: false,
      status: response.status,
      error: payload?.error ?? { code: "REQUEST_FAILED", message: "请求失败" },
    };
  }
  return { ok: true, data: payload.data };
}
