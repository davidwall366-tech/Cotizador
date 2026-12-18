import { z } from "zod";

const vehiculoSchema = z.object({
  largo: z.coerce.number().min(0).default(0),
  ancho: z.coerce.number().min(0).default(0),
  alto: z.coerce.number().min(0).default(0),
});

const itemSchema = z.object({
  tipo: z.enum([
    "vehiculo",
    "carga_general",
    "cajon266",
    "cajon173",
    "cajon231",
    "cajon277",
    "contenedor10",
    "venta_contenedor",
  ]),
  vehiculos: z.array(vehiculoSchema).optional(),
  vehiculoDesc: z.string().optional().default(""),
  cargaM3: z.coerce.number().min(0).optional(),
  cargaDesc: z.string().optional().default(""),
  embalajeCosto: z.coerce.number().min(0).optional(),
  encargo: z.boolean().optional(),
  cajonCantidad: z.coerce.number().min(1).optional(),
  cajonDesc: z.string().optional().default(""),
  ventaPrecio: z.coerce.number().min(0).optional(),
  ventaDescuentoPct: z.coerce.number().int().min(0).max(100).optional(),
});

export const quoteFormSchema = z.object({
  direccion: z.enum(["ida", "vuelta"]).default("ida"),
  cliente: z.string().min(1, "El cliente es obligatorio"),
  clienteRut: z.string().optional().default(""),
  mostrarRut: z.boolean().optional().default(false),
  clienteDireccion: z.string().optional().default(""),
  mostrarDireccion: z.boolean().optional().default(false),
  clienteTelefono: z.string().optional().default(""),
  mostrarTelefono: z.boolean().optional().default(false),
  correo: z
    .string()
    .trim()
    .email("El correo del cliente no es válido. Deja uno solo; los demás van en «Correos adicionales»."),
  correosAdicionales: z
    .string()
    .optional()
    .default("")
    .refine(
      (val) => {
        const parts = val
          .split(/[,;]/)
          .map((s) => s.trim())
          .filter(Boolean);
        return parts.every((p) => z.string().email().safeParse(p).success);
      },
      { message: "Uno o más correos adicionales no son válidos. Sepáralos con coma." }
    ),
  numero: z.coerce.number().int().positive(),
  descuentoPct: z.coerce.number().int().min(0).max(100).optional().default(0),
  montoCerrado: z.coerce.number().int().min(0).optional().default(0),
  fecha: z.string().min(1),
  vigenciaDias: z.coerce.number().int().positive().default(7),
  vendedor: z.string().optional().default(""),
  viajeN: z.string().trim().optional().default(""),
  zarpe: z.string().optional().default(""),
  plazoRecepcion: z.string().optional().default(""),
  notas: z.string().optional().default(""),
  items: z.array(itemSchema).min(1, "Agrega al menos un ítem"),
}).superRefine((q, ctx) => {
  // A quote made only of container sales has no voyage, so no viaje N°.
  const soloVenta = q.items.length > 0 && q.items.every((it) => it.tipo === "venta_contenedor");
  if (!soloVenta && !q.viajeN) {
    ctx.addIssue({ code: "custom", path: ["viajeN"], message: "El N° de viaje es obligatorio" });
  }
});

export type QuoteFormInput = z.infer<typeof quoteFormSchema>;
