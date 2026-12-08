import AuthCard from "@/components/AuthCard";
import LoginForm from "./LoginForm";

export default function LoginPage() {
  return (
    <AuthCard titulo="Acceso usuarios" subtitulo="Ingresa con tu correo de Naviera GV">
      <LoginForm />
    </AuthCard>
  );
}
