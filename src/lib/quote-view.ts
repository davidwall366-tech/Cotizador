import type { Prisma } from "@prisma/client";
import { formatRut } from "@/lib/rut";
import { parseEmailList } from "@/lib/email-utils";
import type { Condicion, Direccion, LineaCosto, QuoteItemInput, TipoItem } from "@/lib/pricing";
import {
  DIRECCION_LABEL,
  condicionesForTipos,
  esSoloVenta,
  fmtDate,
  incluyeForTipos,
  introForTipos,
  logisticaTitulo,
  NUMERACION_CONTINUA_DESDE,
  plazoRecepcionLabel,
  tiposPresentesOf,
  tipoLabelOf,
} from "@/lib/pricing";

export type QuoteWithRelations = Prisma.QuoteGetPayload<{
  include: { items: { include: { vehiculos: true } } };
}>;

export function itemsFromDb(quote: QuoteWithRelations): QuoteItemInput[] {
  return quote.items
    .sort((a, b) => a.order - b.order)
    .map((it) => ({
      tipo: it.tipo as TipoItem,
      vehiculos: it.vehiculos.map((v) => ({ largo: v.largo, ancho: v.ancho, alto: v.alto })),
      vehiculoDesc: it.vehiculoDesc,
      cargaM3: it.cargaM3 ?? undefined,
      cargaDesc: it.cargaDesc,
      embalajeCosto: it.embalajeCosto ?? undefined,
      encargo: it.encargo,
      cajonCantidad: it.cajonCantidad,
      cajonDesc: it.cajonDesc,
      ventaPrecio: it.ventaPrecio,
      ventaDescuentoPct: it.ventaDescuentoPct,
    }));
}

export function lineasFromSnapshot(quote: QuoteWithRelations): LineaCosto[] {
  try {
    return JSON.parse(quote.lineasJson) as LineaCosto[];
  } catch {
    return [];
  }
}

export function tipoLabelForQuote(quote: QuoteWithRelations): string {
  return tipoLabelOf(itemsFromDb(quote));
}

export const ESTADO_COLORS: Record<string, { bg: string; fg: string; label: string }> = {
  pendiente: { bg: "#fef3c7", fg: "#92400e", label: "Pendiente" },
  aprobada: { bg: "#dcfce7", fg: "#166534", label: "Aprobada con Abono" },
  aprobada_sin_abono: { bg: "#dbeafe", fg: "#1e40af", label: "Aprobada sin Abono" },
  rechazada: { bg: "#fee2e2", fg: "#991b1b", label: "Rechazada" },
};

export interface QuoteDocumentViewModel {
  numero: number;
  fecha: string;
  tipoLabel: string;
  estado: { bg: string; fg: string; label: string };
  cliente: string;
  clienteRut: string;
  mostrarRut: boolean;
  clienteDireccion: string;
  mostrarDireccion: boolean;
  clienteTelefono: string;
  mostrarTelefono: boolean;
  correo: string;
  correosAdicionales: string[];
  intro: string;
  viajeN: string;
  direccionLabel: string;
  zarpe: string;
  vigenciaDias: number;
  lineas: LineaCosto[];
  total: number;
  abono: number;
  incluye: string[];
  condiciones: Condicion[];
  logisticaTitulo: string;
  numDeslinde: number;
  numDatosRequeridos: number;
  esVuelta: boolean;
  soloVenta: boolean;
  plazoRecepcionLabel: string;
  plazoRecepcion: string;
  notas: string;
  vendedor: string;
}

/** Derives everything the formal document needs to render from a stored quote. */
export function buildQuoteDocumentViewModel(quote: QuoteWithRelations): QuoteDocumentViewModel {
  const direccion = quote.direccion as Direccion;
  const items = itemsFromDb(quote);
  const tiposPresentes = tiposPresentesOf(items);
  const continua = quote.createdAt >= NUMERACION_CONTINUA_DESDE;

  return {
    numero: quote.numero,
    fecha: fmtDate(quote.fecha),
    tipoLabel: tipoLabelOf(items),
    estado: ESTADO_COLORS[quote.estado],
    cliente: quote.cliente,
    clienteRut: formatRut(quote.clienteRut),
    mostrarRut: quote.mostrarRut,
    clienteDireccion: quote.clienteDireccion,
    mostrarDireccion: quote.mostrarDireccion,
    clienteTelefono: quote.clienteTelefono,
    mostrarTelefono: quote.mostrarTelefono,
    correo: quote.correo,
    correosAdicionales: parseEmailList(quote.correosAdicionales).filter((e) => e !== quote.correo),
    intro: introForTipos(tiposPresentes),
    viajeN: quote.viajeN || "—",
    direccionLabel: DIRECCION_LABEL[direccion],
    zarpe: quote.zarpe || "—",
    vigenciaDias: quote.vigenciaDias,
    lineas: lineasFromSnapshot(quote),
    total: quote.total,
    abono: quote.abono,
    incluye: incluyeForTipos(tiposPresentes, direccion),
    condiciones: condicionesForTipos(tiposPresentes, quote.vigenciaDias),
    logisticaTitulo: logisticaTitulo(direccion, continua ? 6 : 7),
    numDeslinde: continua ? 7 : 8,
    numDatosRequeridos: continua ? 8 : 9,
    esVuelta: direccion === "vuelta",
    soloVenta: esSoloVenta(tiposPresentes),
    plazoRecepcionLabel: plazoRecepcionLabel(direccion),
    plazoRecepcion: quote.plazoRecepcion || "—",
    notas: quote.notas || "",
    vendedor: quote.vendedor || "Naviera GV",
  };
}
