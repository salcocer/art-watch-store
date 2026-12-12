"use client";

import { useActionState } from "react";
import { confirmTwoFactor, type AuthState } from "../actions";

export function ConfirmForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(confirmTwoFactor, undefined);
  return (
    <form action={action} className="a-form">
      <label className="a-field">
        <span>Código que muestra la app</span>
        <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required autoFocus />
      </label>
      {state?.error && <p className="a-note a-note-error">{state.error}</p>}
      <button className="a-btn a-btn-primary" disabled={pending}>
        {pending ? "Comprobando…" : "Activar y entrar"}
      </button>
    </form>
  );
}
