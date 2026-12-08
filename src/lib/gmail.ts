import "server-only";
import nodemailer from "nodemailer";

export function isGmailConfigured(): boolean {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

function getTransport() {
  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD,
    },
  });
}

export interface SendQuoteEmailInput {
  to: string;
  cc?: string[];
  numero: number;
  cliente: string;
  vendedor: string;
  pdf: Buffer;
}

export async function sendQuoteEmail(input: SendQuoteEmailInput): Promise<void> {
  if (!isGmailConfigured()) {
    throw new Error("Gmail no está configurado (faltan GMAIL_USER / GMAIL_APP_PASSWORD).");
  }

  const transport = getTransport();
  await transport.sendMail({
    from: `"Naviera GV" <${process.env.GMAIL_USER}>`,
    to: input.to,
    cc: input.cc?.length ? input.cc : undefined,
    subject: `Cotización N° ${input.numero} — Naviera GV`,
    text:
      `Estimado/a ${input.cliente},\n\n` +
      `Junto con saludarle, adjunto la cotización N° ${input.numero} solicitada.\n\n` +
      `Quedamos atentos a sus comentarios.\n\n` +
      `Atentamente,\n${input.vendedor}\n` +
      `Naviera GV S.A. · +56 9 7519 4982`,
    attachments: [
      {
        filename: `cotizacion-${input.numero}.pdf`,
        content: input.pdf,
        contentType: "application/pdf",
      },
    ],
  });
}

export interface SendEstadoChangeEmailInput {
  to: string;
  cc?: string[];
  numero: number;
  cliente: string;
  vendedor: string;
}

/** Sent automatically when a quote's estado changes to "aprobada". */
export async function sendApprovalEmail(input: SendEstadoChangeEmailInput): Promise<void> {
  if (!isGmailConfigured()) {
    throw new Error("Gmail no está configurado (faltan GMAIL_USER / GMAIL_APP_PASSWORD).");
  }

  const transport = getTransport();
  await transport.sendMail({
    from: `"Naviera GV" <${process.env.GMAIL_USER}>`,
    to: input.to,
    cc: input.cc?.length ? input.cc : undefined,
    subject: `Cotización N° ${input.numero} — Reserva confirmada`,
    text:
      `Estimado/a ${input.cliente},\n\n` +
      `Le confirmamos que hemos recibido el abono de reserva correspondiente a la cotización N° ${input.numero}, ` +
      `por lo que su reserva ha quedado ingresada exitosamente en nuestro sistema.\n\n` +
      `Quedamos atentos a cualquier consulta adicional respecto a su envío.\n\n` +
      `Atentamente,\n${input.vendedor}\n` +
      `Naviera GV S.A. · +56 9 7519 4982`,
  });
}

/**
 * Sent automatically when a quote's estado changes to "aprobada_sin_abono"
 * (approved reservations, e.g. for state entities, that don't require an
 * upfront deposit). Unlike sendApprovalEmail, never mentions an abono.
 */
export async function sendApprovalNoDepositEmail(input: SendEstadoChangeEmailInput): Promise<void> {
  if (!isGmailConfigured()) {
    throw new Error("Gmail no está configurado (faltan GMAIL_USER / GMAIL_APP_PASSWORD).");
  }

  const transport = getTransport();
  await transport.sendMail({
    from: `"Naviera GV" <${process.env.GMAIL_USER}>`,
    to: input.to,
    cc: input.cc?.length ? input.cc : undefined,
    subject: `Cotización N° ${input.numero} — Reserva confirmada`,
    text:
      `Estimado/a ${input.cliente},\n\n` +
      `Le confirmamos que su reserva correspondiente a la cotización N° ${input.numero} ha quedado ` +
      `ingresada exitosamente en nuestro sistema.\n\n` +
      `Quedamos atentos a cualquier consulta adicional respecto a su envío.\n\n` +
      `Atentamente,\n${input.vendedor}\n` +
      `Naviera GV S.A. · +56 9 7519 4982`,
  });
}

/** Sent automatically when a quote's estado changes to "rechazada". */
export async function sendClosedEmail(input: SendEstadoChangeEmailInput): Promise<void> {
  if (!isGmailConfigured()) {
    throw new Error("Gmail no está configurado (faltan GMAIL_USER / GMAIL_APP_PASSWORD).");
  }

  const transport = getTransport();
  await transport.sendMail({
    from: `"Naviera GV" <${process.env.GMAIL_USER}>`,
    to: input.to,
    cc: input.cc?.length ? input.cc : undefined,
    subject: `Cotización N° ${input.numero} — Estado actualizado`,
    text:
      `Estimado/a ${input.cliente},\n\n` +
      `Le informamos que la cotización N° ${input.numero} ha sido cerrada en nuestro sistema. ` +
      `Si en el futuro necesita cotizar un nuevo envío, con gusto le ayudaremos.\n\n` +
      `Atentamente,\n${input.vendedor}\n` +
      `Naviera GV S.A. · +56 9 7519 4982`,
  });
}

export interface SendExpirationAlertInput {
  to: string;
  cc?: string[];
  numero: number;
  cliente: string;
  vigenciaDias: number;
  fechaEmision: string;
  quoteUrl: string;
  /** Sale-only quote: no abono, so the wording must not mention one. */
  esVenta?: boolean;
}

export async function sendExpirationAlertEmail(input: SendExpirationAlertInput): Promise<void> {
  if (!isGmailConfigured()) {
    throw new Error("Gmail no está configurado (faltan GMAIL_USER / GMAIL_APP_PASSWORD).");
  }

  const transport = getTransport();
  await transport.sendMail({
    from: `"Naviera GV" <${process.env.GMAIL_USER}>`,
    to: input.to,
    cc: input.cc?.length ? input.cc : undefined,
    subject: input.esVenta
      ? `Cotización N° ${input.numero} — vencimiento de la vigencia (venta)`
      : `Cotización N° ${input.numero} — vencimiento del plazo de reserva`,
    text: input.esVenta
      ? `Estimados,\n\n` +
        `La cotización N° ${input.numero} para ${input.cliente}, emitida el ${input.fechaEmision}, ` +
        `cumple hoy los ${input.vigenciaDias} días de vigencia y aún figura como Pendiente en el sistema.\n\n` +
        `Si el cliente ya concretó la compra, por favor actualicen el estado de la cotización a ` +
        `"Aprobada sin Abono" en el Cotizador. Si no, la cotización se considerará caducada.\n\n` +
        `Pueden revisar el detalle aquí: ${input.quoteUrl}\n\n` +
        `Este es un aviso automático del Cotizador Naviera GV.`
      : `Estimados,\n\n` +
        `La cotización N° ${input.numero} para ${input.cliente}, emitida el ${input.fechaEmision}, ` +
        `cumple hoy los ${input.vigenciaDias} días de vigencia para el abono de reserva y ` +
        `aún figura como Pendiente en el sistema.\n\n` +
        `Si el cliente ya realizó el abono, por favor actualicen el estado de la cotización a ` +
        `"Aprobada" en el Cotizador. Si no se recibe el abono, la cotización se considerará caducada.\n\n` +
        `Pueden revisar el detalle aquí: ${input.quoteUrl}\n\n` +
        `Este es un aviso automático del Cotizador Naviera GV.`,
  });
}

export interface SendExpirationClientNoticeInput {
  to: string;
  cc?: string[];
  numero: number;
  cliente: string;
  vigenciaDias: number;
  /** Sale-only quote: no abono, so the wording must not mention one. */
  esVenta?: boolean;
}

/**
 * Sent directly to the client when their quote's reservation deadline
 * arrives today and it's still Pendiente. Deliberately separate from
 * sendExpirationAlertEmail (staff-only): this one carries no internal
 * instructions, just a plain heads-up in the client's own voice.
 */
export async function sendExpirationClientNoticeEmail(
  input: SendExpirationClientNoticeInput
): Promise<void> {
  if (!isGmailConfigured()) {
    throw new Error("Gmail no está configurado (faltan GMAIL_USER / GMAIL_APP_PASSWORD).");
  }

  const transport = getTransport();
  await transport.sendMail({
    from: `"Naviera GV" <${process.env.GMAIL_USER}>`,
    to: input.to,
    cc: input.cc?.length ? input.cc : undefined,
    subject: input.esVenta
      ? `Cotización N° ${input.numero} — vence hoy la vigencia de su cotización`
      : `Cotización N° ${input.numero} — vence hoy el plazo de reserva`,
    text: input.esVenta
      ? `Estimado/a ${input.cliente},\n\n` +
        `Le recordamos que hoy vence la vigencia de ${input.vigenciaDias} días de la cotización N° ${input.numero} ` +
        `por la venta de contenedor. Si desea concretar la compra, le agradeceremos confirmarlo a la brevedad; ` +
        `pasado este plazo la cotización quedará sin efecto.\n\n` +
        `Si ya lo hizo, puede ignorar este mensaje.\n\n` +
        `Quedamos atentos a cualquier consulta.\n\n` +
        `Atentamente,\nNaviera GV S.A. · +56 9 7519 4982`
      : `Estimado/a ${input.cliente},\n\n` +
        `Le recordamos que hoy vence el plazo de ${input.vigenciaDias} días para efectuar el abono de reserva ` +
        `de la cotización N° ${input.numero}. Si no recibimos el abono, la cotización será rechazada.\n\n` +
        `Si ya realizó el abono, puede ignorar este mensaje.\n\n` +
        `Quedamos atentos a cualquier consulta.\n\n` +
        `Atentamente,\nNaviera GV S.A. · +56 9 7519 4982`,
  });
}

export interface SendPasswordResetInput {
  to: string;
  nombre: string;
  url: string;
  minutos: number;
}

export async function sendPasswordResetEmail(input: SendPasswordResetInput): Promise<void> {
  if (!isGmailConfigured()) {
    throw new Error("Gmail no está configurado (faltan GMAIL_USER / GMAIL_APP_PASSWORD).");
  }

  const transport = getTransport();
  await transport.sendMail({
    from: `"Naviera GV" <${process.env.GMAIL_USER}>`,
    to: input.to,
    subject: "Restablecer tu contraseña — Cotizador Naviera GV",
    text:
      `Hola ${input.nombre},\n\n` +
      `Recibimos una solicitud para restablecer tu contraseña del Cotizador. Abre este enlace para ` +
      `crear una nueva (vale por ${input.minutos} minutos y sirve una sola vez):\n\n` +
      `${input.url}\n\n` +
      `Si no lo pediste, ignora este correo: tu contraseña no cambia.\n\n` +
      `Cotizador Naviera GV`,
  });
}
