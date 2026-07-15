export function maskSecret(secret: string | null | undefined) {
  if (!secret) return null;
  if (secret.length <= 8) return "****";
  return `${secret.slice(0, 3)}****${secret.slice(-4)}`;
}
