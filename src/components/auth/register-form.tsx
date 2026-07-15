"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("密码至少 8 位");
      return;
    }
    if (password !== confirmPassword) {
      setError("两次输入的密码不一致");
      return;
    }
    setLoading(true);
    const result = await apiFetch<{ user: unknown }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name: name || undefined, email, password }),
    });
    setLoading(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
      <Input placeholder="昵称，可选" value={name} onChange={(event) => setName(event.target.value)} />
      <Input placeholder="邮箱" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      <Input placeholder="密码，至少 8 位" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
      <Input placeholder="确认密码" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
      {error ? <p className="rounded-lg border border-failure/20 bg-failure/10 px-3 py-2 text-sm font-medium text-failure">{error}</p> : null}
      <Button className="w-full" disabled={loading}>{loading ? "注册中..." : "注册"}</Button>
    </form>
  );
}
