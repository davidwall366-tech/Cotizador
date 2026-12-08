import "server-only";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

export const RESET_TTL_MINUTOS = 30;

function firmar(userId: string, expires: number, passwordHash: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET no está configurado.");
  // The current hash is part of the signature, so a link stops working as
  // soon as the password changes — single use without storing tokens.
  return crypto.createHmac("sha256", secret).update(`reset.${userId}.${expires}.${passwordHash}`).digest("hex");
}

export function signResetToken(user: { id: string; passwordHash: string }): string {
  const expires = Date.now() + RESET_TTL_MINUTOS * 60_000;
  return `${user.id}.${expires}.${firmar(user.id, expires, user.passwordHash)}`;
}

/** The active user a reset link belongs to, or null if it's expired, used or forged. */
export async function userFromResetToken(token: string) {
  const [userId, expiresStr, sig] = token.split(".");
  const expires = Number(expiresStr);
  if (!userId || !expires || !sig || Date.now() > expires) return null;

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.active) return null;

  const a = Buffer.from(sig);
  const b = Buffer.from(firmar(user.id, expires, user.passwordHash));
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? user : null;
}
