"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { renderQuotePdf } from "@/lib/pdf";
import { isDropboxConfigured, uploadQuotePdf } from "@/lib/dropbox";
import {
  isGmailConfigured,
  sendApprovalEmail,
  sendApprovalNoDepositEmail,
  sendClosedEmail,
} from "@/lib/gmail";
import { ccAdminsAndCreator } from "@/lib/notify-cc";
import { emailQuoteToClient } from "@/lib/send-quote";

export async function getIntegrationStatus() {
  return { dropbox: isDropboxConfigured(), gmail: isGmailConfigured() };
}

/**
 * Automatic export run right after every quote is created or updated (see
 * quotes.ts, scheduled via next/server's `after`) — no button, no prompt.
 * Never throws — a failed or unconfigured Dropbox export must not block
 * saving a quote. Gated behind DROPBOX_AUTO_EXPORT=1 as a kill switch.
 */
export async function autoExportQuoteToDropbox(quoteId: string): Promise<void> {
  if (process.env.DROPBOX_AUTO_EXPORT !== "1") return;
  if (!isDropboxConfigured()) return;
  try {
    const quote = await prisma.quote.findUnique({ where: { id: quoteId } });
    if (!quote) return;
    const pdf = await renderQuotePdf(quoteId);
    await uploadQuotePdf(quote, pdf);
  } catch (err) {
    console.error("[dropbox] auto-export failed for quote", quoteId, err);
  }
}

export async function sendQuoteByEmail(quoteId: string): Promise<void> {
  const session = await auth();
  if (!session?.user) throw new Error("No autenticado.");
  await emailQuoteToClient(quoteId);
}

/**
 * Automatic notification run right after a quote's estado changes to
 * "aprobada", "aprobada_sin_abono" or "rechazada" (see quotes.ts, scheduled
 * via next/server's `after`) — no button, no prompt. Never throws — a failed
 * or unconfigured Gmail must not block the estado change itself.
 */
export async function notifyEstadoChange(
  quoteId: string,
  estado: "aprobada" | "aprobada_sin_abono" | "rechazada"
): Promise<void> {
  if (!isGmailConfigured()) return;
  try {
    const quote = await prisma.quote.findUnique({
      where: { id: quoteId },
      include: { createdBy: true },
    });
    if (!quote) return;

    const cc = await ccAdminsAndCreator(quote);
    const input = {
      to: quote.correo,
      cc,
      numero: quote.numero,
      cliente: quote.cliente,
      vendedor: quote.vendedor || "Naviera GV",
    };

    if (estado === "aprobada") {
      await sendApprovalEmail(input);
    } else if (estado === "aprobada_sin_abono") {
      await sendApprovalNoDepositEmail(input);
    } else {
      await sendClosedEmail(input);
    }
  } catch (err) {
    console.error("[gmail] estado-change notify failed for quote", quoteId, err);
  }
}
