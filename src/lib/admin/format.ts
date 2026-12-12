import type { CommissionStatus, OrderStatus } from "@/db/schema";

/** Cents of the store currency → "149,00 €". */
export function eur(cents: number | null | undefined, currency = "eur") {
  return new Intl.NumberFormat("es-ES", { style: "currency", currency: currency.toUpperCase() }).format((cents ?? 0) / 100);
}

export function day(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" }).format(new Date(d));
}

export function dateTime(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d));
}

export function ago(d: Date | string | null | undefined) {
  if (!d) return "—";
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "ahora";
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  return `hace ${Math.round(s / 86400)} d`;
}

export const orderNumber = (id: number) => `#${1000 + id}`;

export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: string }> = {
  awaiting_payment: { label: "Esperando pago", tone: "amber" },
  paid: { label: "Pagado", tone: "teal" },
  in_production: { label: "En producción", tone: "navy" },
  ready: { label: "Listo para enviar", tone: "green" },
  shipped: { label: "Enviado", tone: "green" },
  delivered: { label: "Entregado", tone: "grey" },
  cancelled: { label: "Cancelado", tone: "grey" },
  refunded: { label: "Reembolsado", tone: "grey" },
  payment_failed: { label: "Pago fallido", tone: "red" },
};

export const COMMISSION_STATUS: Record<CommissionStatus, { label: string; tone: string }> = {
  new: { label: "Nueva solicitud", tone: "teal" },
  quoted: { label: "Presupuesto enviado", tone: "amber" },
  deposit_paid: { label: "Señal pagada", tone: "navy" },
  sketch_sent: { label: "Boceto enviado", tone: "amber" },
  sketch_approved: { label: "Boceto aprobado", tone: "navy" },
  balance_paid: { label: "Pagado del todo", tone: "green" },
  shipped: { label: "Enviado", tone: "grey" },
  declined: { label: "Rechazado", tone: "grey" },
};

export const RETURN_STATUS = {
  requested: { label: "Solicitada", tone: "amber" },
  approved: { label: "Aprobada", tone: "navy" },
  received: { label: "Recibida", tone: "teal" },
  refunded: { label: "Reembolsada", tone: "green" },
  rejected: { label: "Rechazada", tone: "grey" },
} as const;

export const ROLE_LABEL = { owner: "Propietario", workshop: "Taller", support: "Atención al cliente" } as const;

/** Carriers with a tracking page; {n} is the tracking number. */
export const CARRIERS: Record<string, { name: string; url: string }> = {
  correos: { name: "Correos", url: "https://www.correos.es/es/es/herramientas/localizador/envios/detalle?tracking-number={n}" },
  seur: { name: "SEUR", url: "https://www.seur.com/livetracking/?segOnlineIdentificador={n}" },
  gls: { name: "GLS", url: "https://gls-group.com/ES/es/seguimiento-envio?match={n}" },
  mrw: { name: "MRW", url: "https://www.mrw.es/seguimiento_envios/MRW_resultados_consultas.asp?modo=nacional&envio={n}" },
  dhl: { name: "DHL", url: "https://www.dhl.com/es-es/home/tracking.html?tracking-id={n}" },
  ups: { name: "UPS", url: "https://www.ups.com/track?tracknum={n}" },
  other: { name: "Otro", url: "" },
};

export function trackingUrl(carrier: string | null, number: string | null) {
  if (!carrier || !number) return null;
  const c = CARRIERS[carrier];
  return c?.url ? c.url.replace("{n}", encodeURIComponent(number)) : null;
}

export const EU = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"];

export function countryName(code: string | null | undefined) {
  if (!code) return "—";
  try {
    return new Intl.DisplayNames(["es"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Adds business days (Mon–Fri) to a date. */
export function addBusinessDays(from: Date, days: number) {
  const d = new Date(from);
  let left = days;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    const wd = d.getDay();
    if (wd !== 0 && wd !== 6) left--;
  }
  return d;
}

/** Days until a due date (negative = late). */
export function daysLeft(due: Date | string | null | undefined) {
  if (!due) return null;
  return Math.ceil((new Date(due).getTime() - Date.now()) / 86400000);
}

/** Now, or a number of days from now (negative = ago). */
export function fromNow(days = 0) {
  return new Date(Date.now() + days * 86400000);
}

export const currentYear = () => new Date().getFullYear();
