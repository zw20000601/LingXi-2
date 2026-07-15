import { cookies } from "next/headers";
import { randomBytes, createHash } from "crypto";
import bcrypt from "bcryptjs";
import type { ResponseCookie } from "next/dist/compiled/@edge-runtime/cookies";
import { UserStatus } from "@prisma/client";
import { prisma } from "@/lib/db";

export const SESSION_COOKIE = "lingxi_session";
const SESSION_DAYS = 14;

function getSessionSecret() {
  return process.env.SESSION_SECRET ?? "development-session-secret-change-me";
}

function shouldUseSecureCookie() {
  return process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE === "true";
}

export function getSessionCookieOptions(expiresAt?: Date): Partial<ResponseCookie> {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    ...(expiresAt ? { expires: expiresAt } : {}),
  };
}

export function hashSessionToken(token: string) {
  return createHash("sha256").update(`${token}.${getSessionSecret()}`).digest("hex");
}

export function createRawSessionToken() {
  return randomBytes(32).toString("base64url");
}

export async function hashPassword(password: string) {
  const rounds = Number(process.env.PASSWORD_SALT_ROUNDS ?? 10);
  return bcrypt.hash(password, rounds);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function toSafeUser(user: {
  id: string;
  email: string;
  phone: string | null;
  name: string | null;
  role: string;
  status: string;
  avatar: string | null;
  createdAt: Date;
  lastLoginAt: Date | null;
}) {
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    name: user.name,
    role: user.role,
    status: user.status,
    avatar: user.avatar,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
  };
}

export async function createSession(userId: string) {
  const token = createRawSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashSessionToken(token),
      expiresAt,
    },
  });

  cookies().set(SESSION_COOKIE, token, getSessionCookieOptions(expiresAt));

  return { token, expiresAt };
}

export async function clearSession() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: hashSessionToken(token) } });
  }
  cookies().set(SESSION_COOKIE, "", { ...getSessionCookieOptions(), maxAge: 0 });
}

export async function getCurrentUser() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return getCurrentUserBySessionToken(token);
}

export async function getCurrentUserBySessionToken(token: string) {
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: { user: true },
  });

  if (!session || session.expiresAt <= new Date()) {
    if (session) {
      await prisma.session.delete({ where: { id: session.id } });
    }
    return null;
  }

  if (session.user.status !== UserStatus.ACTIVE) {
    return null;
  }

  return session.user;
}
