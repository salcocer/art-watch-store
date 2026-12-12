"use client";

import { useActionState } from "react";
import { acceptInvite, type AuthState } from "../../actions";

export function InviteForm({ token, name }: { token: string; name: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(acceptInvite, undefined);
  return (
    <form action={action} className="a-form">
      <input type="hidden" name="token" value={token} />
      <label className="a-field">
        <span>Tu nombre</span>
        <input name="name" defaultValue={name} required autoComplete="name" />
      </label>
      <label className="a-field">
        <span>Contraseña (mínimo 12 caracteres)</span>
        <input name="password" type="password" minLength={12} required autoComplete="new-password" />
      </label>
      <label className="a-field">
        <span>Repite la contraseña</span>
        <input name="confirm" type="password" minLength={12} required autoComplete="new-password" />
      </label>
      {state?.error && <p className="a-note a-note-error">{state.error}</p>}
      <button className="a-btn a-btn-primary" disabled={pending}>
        {pending ? "Creando…" : "Crear mi cuenta"}
      </button>
    </form>
  );
}
