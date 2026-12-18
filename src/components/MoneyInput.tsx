"use client";

import type { InputHTMLAttributes } from "react";

/** "1234567" → "1.234.567" (separador de miles chileno). */
function conMiles(digitos: string): string {
  return digitos.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Campo de monto en pesos enteros que muestra el separador de miles mientras se escribe.
 * `value` y `onValueChange` usan solo dígitos ("1234567"), igual que antes con type="number",
 * así que el resto del formulario no cambia.
 */
export default function MoneyInput({
  value,
  onValueChange,
  ...rest
}: {
  value: string;
  onValueChange: (digitos: string) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "inputMode">) {
  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={conMiles(value)}
      onChange={(e) => onValueChange(e.target.value.replace(/\D/g, ""))}
    />
  );
}
