"use client";

import { useTransition } from "react";
import { actualizarDeAlta } from "../actions";

export function DeAltaButton({ clienteId, deAlta }: { clienteId: string; deAlta: boolean }) {
  const [pending, startTransition] = useTransition();

  const toggle = () => startTransition(() => actualizarDeAlta(clienteId, !deAlta));

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      title={
        deAlta
          ? "Ya no te avisa que falta programar la semana siguiente — tocá para reactivar los avisos"
          : "Deja de avisarte \"falta programar la semana siguiente\" para este cliente — no afecta el portal ni sus sesiones"
      }
      className={`rounded-lg border px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${
        deAlta ? "dp-text-brand border-current" : "dp-muted border-black/10 hover:dp-text-brand"
      }`}
    >
      {pending ? "…" : deAlta ? "✓ De alta" : "🎓 Dar de alta"}
    </button>
  );
}
