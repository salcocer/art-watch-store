"use client";

export function PrintButton() {
  return (
    <button className="a-btn a-btn-primary" onClick={() => window.print()}>
      Imprimir
    </button>
  );
}
