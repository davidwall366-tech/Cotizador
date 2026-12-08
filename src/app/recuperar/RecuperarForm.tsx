"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { solicitarRestablecer } from "@/app/actions/password";

export default function RecuperarForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await solicitarRestablecer(email);
      if (result.error !== undefined) setError(result.error);
      else setEnviado(true);
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      {enviado ? (
        <div className="text-sm text-[#166534] bg-[#f0fdf4] border border-[#bbf7d0] rounded-lg px-3.5 py-3">
          Si ese correo pertenece a una cuenta activa, te acabamos de enviar un enlace. Revisa tu bandeja de
          entrada y la carpeta de spam.
        </div>
      ) : (
        <>
          <div>
            <label className="block mb-2 text-[11px] font-bold uppercase tracking-wider text-[#94a3b8]">
              Correo
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="empleado@navieragv.cl"
              autoComplete="email"
              className="w-full pb-2.5 border-0 border-b-[1.5px] border-[#e5e9ee] text-[15px] outline-none bg-transparent text-[#0e2a43]"
            />
          </div>
          {error && <div className="text-sm text-[#991b1b]">{error}</div>}
          <button
            type="submit"
            disabled={pending}
            className="mt-3 bg-[#0e2a43] text-white border-0 rounded-[9px] py-3.5 text-sm font-bold tracking-wide cursor-pointer hover:bg-[#123a5c] disabled:opacity-60"
          >
            {pending ? "Enviando..." : "Enviar enlace"}
          </button>
        </>
      )}
      <Link href="/login" className="text-xs font-semibold text-[#1f6fb8] text-center">
        Volver al ingreso
      </Link>
    </form>
  );
}
