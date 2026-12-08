"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { restablecerClave } from "@/app/actions/password";

const inputStyle =
  "w-full pb-2.5 border-0 border-b-[1.5px] border-[#e5e9ee] text-[15px] outline-none bg-transparent text-[#0e2a43]";
const lblStyle = "block mb-2 text-[11px] font-bold uppercase tracking-wider text-[#94a3b8]";

export default function RestablecerForm({ token, valido }: { token: string; valido: boolean }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    startTransition(async () => {
      const result = await restablecerClave(token, password);
      if (result.error !== undefined) setError(result.error);
      else setListo(true);
    });
  }

  // Checked before `valido`: once the password changes the link is spent, and
  // the page may re-render with valido=false right after succeeding.
  if (listo) {
    return (
      <div className="flex flex-col gap-5">
        <div className="text-sm text-[#166534] bg-[#f0fdf4] border border-[#bbf7d0] rounded-lg px-3.5 py-3">
          Contraseña cambiada correctamente.
        </div>
        <Link href="/login" className="bg-[#0e2a43] !text-white rounded-[9px] py-3.5 text-sm font-bold text-center">
          Ingresar
        </Link>
      </div>
    );
  }

  if (!valido) {
    return (
      <div className="flex flex-col gap-5">
        <div className="text-sm text-[#991b1b]">El enlace venció o ya se usó.</div>
        <Link href="/recuperar" className="text-xs font-semibold text-[#1f6fb8] text-center">
          Pedir un enlace nuevo
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <div>
        <label className={lblStyle}>Nueva contraseña (mínimo 8)</label>
        <input
          type={showPassword ? "text" : "password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          className={inputStyle}
        />
      </div>
      <div>
        <label className={lblStyle}>Repetir contraseña</label>
        <input
          type={showPassword ? "text" : "password"}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
          className={inputStyle}
        />
      </div>
      <button
        type="button"
        onClick={() => setShowPassword((v) => !v)}
        className="self-start text-xs font-semibold text-[#1f6fb8] cursor-pointer"
      >
        {showPassword ? "Ocultar" : "Ver"} contraseña
      </button>
      {error && <div className="text-sm text-[#991b1b]">{error}</div>}
      <button
        type="submit"
        disabled={pending || password.length < 8 || !confirm}
        className="mt-3 bg-[#0e2a43] text-white border-0 rounded-[9px] py-3.5 text-sm font-bold tracking-wide cursor-pointer hover:bg-[#123a5c] disabled:opacity-60"
      >
        {pending ? "Guardando..." : "Guardar contraseña"}
      </button>
    </form>
  );
}
