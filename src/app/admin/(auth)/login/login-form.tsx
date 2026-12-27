"use client";

import { useActionState } from "react";
import { login, verifyCode, type AuthState } from "../actions";

export function LoginForm({ startAtCode, google, googleError }: { startAtCode: boolean; google: boolean; googleError?: string }) {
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
    <>
      {googleError && <p className="a-note a-note-error">{googleError}</p>}
      {google && (
        <>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- an API route that leaves for Google, not a page */}
          <a href="/api/admin/google" className="a-btn a-google">
            <GoogleLogo /> Continuar con Google
          </a>
          <p className="a-or">o con tu contraseña</p>
        </>
      )}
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
    </>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
