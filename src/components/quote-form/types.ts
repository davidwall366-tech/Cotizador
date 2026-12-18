import type { TipoItem } from "@/lib/pricing";

export interface VehiculoRow {
  largo: string;
  ancho: string;
  alto: string;
}

export interface ItemState {
  tipo: TipoItem;
  vehiculos: VehiculoRow[];
  vehiculoDesc: string;
  cargaM3: string;
  cargaDesc: string;
  embalajeCosto: string;
  encargo: boolean;
  cajonCantidad: string;
  cajonDesc: string;
  ventaPrecio: string;
  ventaDescuentoPct: string;
}

export function blankItemState(tipo: TipoItem = "vehiculo"): ItemState {
  return {
    tipo,
    vehiculos: [{ largo: "", ancho: "", alto: "" }],
    vehiculoDesc: "",
    cargaM3: "",
    cargaDesc: "",
    embalajeCosto: "",
    encargo: false,
    cajonCantidad: "1",
    cajonDesc: "",
    ventaPrecio: "",
    ventaDescuentoPct: "",
  };
}

export interface QuoteFormState {
  direccion: "ida" | "vuelta";
  cliente: string;
  clienteRut: string;
  mostrarRut: boolean;
  clienteDireccion: string;
  mostrarDireccion: boolean;
  clienteTelefono: string;
  mostrarTelefono: boolean;
  correo: string;
  correosAdicionales: string;
  numero: string;
  descuentoPct: string;
  montoCerrado: string;
  fecha: string;
  vigenciaDias: string;
  vendedor: string;
  viajeN: string;
  zarpe: string;
  plazoRecepcion: string;
  notas: string;
  items: ItemState[];
}
