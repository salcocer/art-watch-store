"use client";

import { useActionState } from "react";
import { login, verifyCode, type AuthState } from "../actions";

export function LoginForm({ startAtCode }: { startAtCode: boolean }) {
  const [pwState, pwAction, pwPending] = useActionState<AuthState, FormData>(login, undefined);
  const [codeState, codeAction, codePending] = useActionState<AuthState, FormData>(verifyCode, undefined);
  const onCode = startAtCode || pwState?.step === "code" || codeState?.step === "code";

  if (onCode) {
    return (
      <form action={codeAction} className="a-form">
        <p>Abre tu app de autenticación y escribe el código de 6 dígitos de Nanudi Admin.</p>
        <label className="a-field">
          <span>Código</span>
          <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required autoFocus />
        </label>
        {codeState?.error && <p className="a-note a-note-error">{codeState.error}</p>}
        <button className="a-btn a-btn-primary" disabled={codePending}>
          {codePending ? "Comprobando…" : "Entrar"}
        </button>
      </form>
    );
  }

  return (
    <form action={pwAction} className="a-form">
      <label className="a-field">
        <span>Email</span>
        <input name="email" type="email" autoComplete="username" required autoFocus />
      </label>
      <label className="a-field">
        <span>Contraseña</span>
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      {pwState?.error && <p className="a-note a-note-error">{pwState.error}</p>}
      <button className="a-btn a-btn-primary" disabled={pwPending}>
        {pwPending ? "Comprobando…" : "Continuar"}
      </button>
    </form>
  );
}
