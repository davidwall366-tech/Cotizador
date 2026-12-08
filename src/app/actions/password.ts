"use server";

import { after } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { isGmailConfigured, sendPasswordResetEmail } from "@/lib/gmail";
import { RESET_TTL_MINUTOS, signResetToken, userFromResetToken } from "@/lib/reset-token";
import { toActionResult, UserFacingError, type ActionResult } from "@/lib/action-result";

// Public actions (no session): this is how someone locked out gets back in.

const ESPERA_ENTRE_CORREOS_MS = 2 * 60_000;

function appUrl(): string {
  return process.env.APP_URL || process.env.NEXTAUTH_URL || "http://localhost:3000";
}

/**
 * Always answers the same whether or not the email belongs to an account, so
 * this form can't be used to find out who has one.
 */
export async function solicitarRestablecer(email: string): Promise<ActionResult<{ ok: true }>> {
  return toActionResult(async () => {
    const correo = String(email).trim();
    if (!correo) throw new UserFacingError("Ingresa tu correo.");
    if (!isGmailConfigured()) {
      throw new UserFacingError("El envío de correos no está disponible. Pide ayuda a un administrador.");
    }

    after(async () => {
      try {
        const user = await prisma.user.findFirst({
          where: { email: { equals: correo, mode: "insensitive" }, active: true },
        });
        if (!user?.email) return;

        // At most one email every couple of minutes per account.
        const { count } = await prisma.user.updateMany({
          where: {
            id: user.id,
            OR: [
              { resetSolicitadoEn: null },
              { resetSolicitadoEn: { lt: new Date(Date.now() - ESPERA_ENTRE_CORREOS_MS) } },
            ],
          },
          data: { resetSolicitadoEn: new Date() },
        });
        if (count === 0) return;

        await sendPasswordResetEmail({
          to: user.email,
          nombre: user.nombre,
          minutos: RESET_TTL_MINUTOS,
          url: `${appUrl()}/restablecer?token=${signResetToken(user)}`,
        });
      } catch (err) {
        console.error("[password-reset] could not send the email", err);
      }
    });

    return { ok: true as const };
  });
}

export async function restablecerClave(token: string, password: string): Promise<ActionResult<{ ok: true }>> {
  return toActionResult(async () => {
    if (typeof password !== "string" || password.length < 8 || password.length > 128) {
      throw new UserFacingError("La contraseña debe tener al menos 8 caracteres.");
    }
    const user = await userFromResetToken(String(token));
    if (!user) throw new UserFacingError("El enlace venció o ya se usó. Pide uno nuevo.");

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(password, 12) },
    });
    return { ok: true as const };
  });
}
