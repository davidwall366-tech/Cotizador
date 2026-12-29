import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { computeQuoteTotals, itemValid, mkItem, type QuoteItemInput } from "@/lib/pricing";
import { getTarifas } from "@/lib/tarifas";
import { autoExportQuoteToDropbox } from "@/app/actions/integrations";
import { isGmailConfigured } from "@/lib/gmail";
import { emailQuoteToClient } from "@/lib/send-quote";

// Entrada privada para el bot de WhatsApp (proyecto bot-whatsapp-naviera-gv).
// Crea la cotización («pendiente») y la envía por correo al cliente, con copia a los
// administradores, igual que el botón «Enviar por correo al cliente» del cotizador.
// Solo acepta lo que el bot puede cotizar por WhatsApp: carga general y cajones, hasta 50 m³,
// y vehículos solo de vuelta (Rapa Nui → Valparaíso); de ida hay lista de espera.

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_M3 = 50;
const CAJON_M3 = { cajon266: 2.66, cajon173: 1.73, cajon231: 2.31, cajon277: 2.77 } as const;

const itemSchema = z.object({
  tipo: z.enum(["carga_general", "cajon266", "cajon173", "cajon231", "cajon277", "vehiculo"]),
  m3: z.coerce.number().min(0).max(MAX_M3).optional(),
  cantidad: z.coerce.number().int().min(1).max(20).optional(),
  descripcion: z.string().trim().max(200).optional().default(""),
  encargo: z.boolean().optional().default(false),
  // Solo vehículos: medidas en metros.
  largo: z.coerce.number().min(0).max(15).optional(),
  ancho: z.coerce.number().min(0).max(4).optional(),
  alto: z.coerce.number().min(0).max(5).optional(),
});

const botQuoteSchema = z.object({
  cliente: z.string().trim().min(1, "Falta el nombre del cliente").max(120),
  clienteRut: z.string().trim().max(20).optional().default(""),
  correo: z.string().trim().email("El correo del cliente no es válido"),
  clienteTelefono: z.string().trim().max(30).optional().default(""),
  direccion: z.enum(["ida", "vuelta"]).default("ida"),
  viajeN: z.string().trim().min(1, "Falta el N° de viaje").max(20),
  zarpe: z.string().trim().max(80).optional().default(""),
  plazoRecepcion: z.string().trim().max(120).optional().default(""),
  // Tarifa final por m³ (transporte + seguro) que el bot le informó al cliente.
  tarifaEsperada: z.coerce.number().int().positive().optional(),
  notas: z.string().trim().max(500).optional().default(""),
  items: z.array(itemSchema).min(1, "Falta la carga").max(10),
});

function authorized(req: Request): boolean {
  const secret = process.env.BOT_API_SECRET;
  if (!secret) return false;
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  // Se comparan los hash para que el largo no delate nada.
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(secret).digest();
  return given.length > 0 && timingSafeEqual(a, b);
}

function hoyEnChile(): string {
  // AAAA-MM-DD en la zona horaria de Chile.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date());
}

export async function POST(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = botQuoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Datos inválidos." },
      { status: 400 },
    );
  }
  const input = parsed.data;

  if (input.direccion !== "vuelta" && input.items.some((it) => it.tipo === "vehiculo")) {
    return NextResponse.json(
      { error: "Los vehículos solo se cotizan de Rapa Nui a Valparaíso." },
      { status: 422 },
    );
  }

  // encargo = true marca la casilla «Va en cajón o contenedor de encargos (+25%)».
  const items: QuoteItemInput[] = input.items.map((it) =>
    it.tipo === "vehiculo"
      ? mkItem("vehiculo", {
          vehiculos: [{ largo: it.largo ?? 0, ancho: it.ancho ?? 0, alto: it.alto ?? 0 }],
          vehiculoDesc: it.descripcion,
        })
      : it.tipo === "carga_general"
      ? mkItem("carga_general", {
          cargaM3: it.m3,
          cargaDesc: it.descripcion,
          encargo: it.encargo,
          vehiculos: undefined,
        })
      : mkItem(it.tipo, { cajonCantidad: it.cantidad ?? 1, cajonDesc: it.descripcion, vehiculos: undefined }),
  );
  if (!items.every(itemValid)) {
    return NextResponse.json({ error: "Cada carga general necesita sus m³, y cada vehículo su largo, ancho y alto." }, { status: 400 });
  }
  const m3Total = input.items.reduce(
    (sum, it) =>
      sum +
      (it.tipo === "vehiculo"
        ? (it.largo ?? 0) * (it.ancho ?? 0) * (it.alto ?? 0)
        : it.tipo === "carga_general"
          ? (it.m3 ?? 0)
          : CAJON_M3[it.tipo] * (it.cantidad ?? 1)),
    0,
  );
  if (m3Total > MAX_M3) {
    return NextResponse.json(
      { error: `Supera los ${MAX_M3} m³ que se cotizan por WhatsApp.` },
      { status: 422 },
    );
  }

  const tarifas = await getTarifas();
  // Si la tarifa vigente no es la que se le informó al cliente, no se envía nada.
  const tarifaVuelta = tarifas.maritimoVuelta + tarifas.seguroCargaPorM3;
  if (input.direccion === "vuelta" && input.tarifaEsperada && input.tarifaEsperada !== tarifaVuelta) {
    return NextResponse.json(
      { error: `La tarifa de vuelta del cotizador es ${tarifaVuelta} por m³ y el bot informa ${input.tarifaEsperada}.` },
      { status: 409 },
    );
  }
  const { lineas, total, abono } = computeQuoteTotals(items, input.direccion, tarifas, 0, 0);

  const notas = ["Cotización creada y enviada por el bot de WhatsApp.", input.notas]
    .filter(Boolean)
    .join("\n");

  // El N° es correlativo; si dos cotizaciones se crean a la vez, se reintenta con el siguiente.
  for (let intento = 0; intento < 3; intento++) {
    const last = await prisma.quote.findFirst({ orderBy: { numero: "desc" }, select: { numero: true } });
    const numero = (last?.numero ?? 1023) + 1;
    try {
      const quote = await prisma.quote.create({
        data: {
          numero,
          direccion: input.direccion,
          cliente: input.cliente,
          clienteRut: input.clienteRut,
          mostrarRut: Boolean(input.clienteRut),
          clienteTelefono: input.clienteTelefono,
          correo: input.correo,
          fecha: new Date(hoyEnChile()),
          vendedor: "Bot WhatsApp",
          viajeN: input.viajeN,
          zarpe: input.zarpe,
          plazoRecepcion: input.plazoRecepcion,
          notas,
          estado: "pendiente",
          lineasJson: JSON.stringify(lineas),
          total,
          abono,
          items: {
            create: items.map((it, order) => ({
              order,
              tipo: it.tipo,
              vehiculoDesc: it.vehiculoDesc,
              cargaM3: it.cargaM3,
              cargaDesc: it.cargaDesc,
              encargo: it.encargo === true,
              cajonCantidad: it.cajonCantidad ?? 1,
              cajonDesc: it.cajonDesc,
              vehiculos:
                it.tipo === "vehiculo" && it.vehiculos
                  ? { create: it.vehiculos.map((v) => ({ largo: v.largo, ancho: v.ancho, alto: v.alto })) }
                  : undefined,
            })),
          },
        },
      });
      revalidatePath("/cotizaciones");
      after(() => autoExportQuoteToDropbox(quote.id));
      // Si el correo falla, la cotización igual queda guardada y el bot avisa a Carolina.
      let enviada = false;
      if (isGmailConfigured()) {
        try {
          await emailQuoteToClient(quote.id);
          enviada = true;
        } catch (err) {
          console.error("[bot] no se pudo enviar la cotización", numero, err);
        }
      }
      return NextResponse.json({ id: quote.id, numero, total, abono, enviada, m3: Math.round(m3Total * 100) / 100 });
    } catch (err) {
      const repetido = err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
      if (!repetido) throw err;
    }
  }
  return NextResponse.json({ error: "No se pudo asignar un N° de cotización." }, { status: 503 });
}
