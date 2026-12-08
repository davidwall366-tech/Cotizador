// Restablece la contraseña de un usuario del Cotizador.
// Uso:  node scripts/restablecer-clave.mjs correo@navieragv.cl
// Pide la cadena de conexión de la base (Neon) y la contraseña nueva; no
// muestra ni guarda ninguna de las dos.
import readline from "node:readline";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const correo = process.argv[2];
if (!correo) {
  console.error("Falta el correo del usuario.");
  process.exit(1);
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
const lineas = rl[Symbol.asyncIterator]();
rl._writeToOutput = () => {};

/** Pregunta sin mostrar en pantalla lo que se escribe o pega. */
async function preguntarOculto(texto) {
  process.stdout.write(texto);
  const { value = "" } = await lineas.next();
  process.stdout.write("\n");
  return value;
}

let prisma;
try {
  // Acepta también la línea completa que copia Neon: psql 'postgresql://…'
  const url = (await preguntarOculto("Pega la cadena de conexión de Neon y presiona Enter: "))
    .match(/postgres(?:ql)?:\/\/[^\s'"]+/)?.[0];
  if (!url) throw new Error("Eso no es una cadena de conexión (debe empezar con postgresql://).");

  prisma = new PrismaClient({ datasourceUrl: url });
  const user = await prisma.user.findFirst({ where: { email: { equals: correo, mode: "insensitive" } } });
  if (!user) throw new Error(`En esa base no hay ningún usuario con el correo ${correo}.`);
  console.log(`Cuenta: ${user.nombre} · ${user.email} · ${user.role} · ${user.active ? "activa" : "DESACTIVADA"}`);

  const clave = await preguntarOculto("Nueva contraseña (mínimo 8): ");
  if (clave.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres.");
  if ((await preguntarOculto("Repítela: ")) !== clave) throw new Error("Las contraseñas no coinciden.");

  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(clave, 12) } });
  console.log("Listo: contraseña cambiada. Ya puedes ingresar al Cotizador.");
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  rl.close();
  await prisma?.$disconnect();
}
