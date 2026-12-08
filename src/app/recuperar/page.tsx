import AuthCard from "@/components/AuthCard";
import RecuperarForm from "./RecuperarForm";

export default function RecuperarPage() {
  return (
    <AuthCard titulo="Olvidé mi contraseña" subtitulo="Te enviaremos un enlace a tu correo">
      <RecuperarForm />
    </AuthCard>
  );
}
