import "server-only";
import { prisma } from "@/lib/prisma";
import { renderQuotePdf } from "@/lib/pdf";
import { sendQuoteEmail } from "@/lib/gmail";
import { ccAdminsAndCreator } from "@/lib/notify-cc";
import { parseEmailList } from "@/lib/email-utils";

/**
 * Envía la cotización por correo al cliente, con copia a los administradores
 * y a quien la creó. No revisa sesión: quien la llame debe haber autorizado
 * antes (el botón del cotizador o la entrada privada del bot).
 */
export async function emailQuoteToClient(quoteId: string): Promise<void> {
  const quote = await prisma.quote.findUnique({
    where: { id: quoteId },
    include: { createdBy: true },
  });
  if (!quote) throw new Error("Cotización no encontrada.");

  const pdf = await renderQuotePdf(quoteId);

  // El correo del cliente siempre va primero en `to`; los adicionales se agregan.
  const extraTo = parseEmailList(quote.correosAdicionales).filter((e) => e !== quote.correo);
  const toList = [quote.correo, ...extraTo];

  // Copia a quien la creó y a todos los administradores activos, sin repetir destinatarios.
  const cc = (await ccAdminsAndCreator(quote)).filter((e) => !toList.includes(e));

  await sendQuoteEmail({
    to: toList.join(", "),
    cc,
    numero: quote.numero,
    cliente: quote.cliente,
    vendedor: quote.vendedor || "Naviera GV",
    pdf,
  });
}
