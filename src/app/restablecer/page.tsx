import AuthCard from "@/components/AuthCard";
import { userFromResetToken } from "@/lib/reset-token";
import RestablecerForm from "./RestablecerForm";

export default async function RestablecerPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;
  const user = await userFromResetToken(token);

  return (
    <AuthCard titulo="Nueva contraseña" subtitulo={user ? `Cuenta de ${user.nombre}` : "Enlace no válido"}>
      <RestablecerForm token={token} valido={Boolean(user)} />
    </AuthCard>
  );
}
