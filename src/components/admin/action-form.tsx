"use client";

import { useActionState, useEffect, useRef } from "react";

export type ActionResult = { ok?: string; error?: string } | undefined;

/**
 * A form for a server action that reports back: shows the action's success or
 * error message, and disables the button while it runs.
 */
export function ActionForm({
  action,
  children,
  submit,
  className = "a-form",
  buttonClass = "a-btn a-btn-primary",
  resetOnSuccess,
}: {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  children?: React.ReactNode;
  submit?: string;
  className?: string;
  buttonClass?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSuccess && state?.ok) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      {state?.error && <p className="a-note a-note-error">{state.error}</p>}
      {state?.ok && <p className="a-note a-note-ok">{state.ok}</p>}
      {submit && (
        <div>
          <button className={buttonClass} disabled={pending}>
            {pending ? "Un momento…" : submit}
          </button>
        </div>
      )}
    </form>
  );
}
