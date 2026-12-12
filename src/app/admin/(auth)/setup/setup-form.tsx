"use client";

import { useActionState } from "react";
import { setupOwner, type AuthState } from "../actions";

export function SetupForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(setupOwner, undefined);
  return (
    <form action={action} className="a-form">
      <label className="a-field">
        <span>Código de instalación</span>
        <input name="token" type="password" required autoComplete="off" />
        <small>El valor de ADMIN_SETUP_TOKEN en las variables de entorno.</small>
      </label>
      <label className="a-field">
        <span>Tu nombre</span>
        <input name="name" required autoComplete="name" />
      </label>
      <label className="a-field">
        <span>Email</span>
        <input name="email" type="email" required autoComplete="username" />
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
        {pending ? "Creando…" : "Crear cuenta de propietario"}
      </button>
    </form>
  );
}
