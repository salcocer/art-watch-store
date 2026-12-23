// Shared by the «Redes» pages and the server. The calendar works in Spain's time,
// whatever the clock of the server or of the computer looking at it.

import type { SocialNetwork } from "@/db/schema";

export const NETWORKS: { key: SocialNetwork; label: string; short: string }[] = [
  { key: "instagram", label: "Instagram", short: "IG" },
  { key: "tiktok", label: "TikTok", short: "TT" },
  { key: "facebook", label: "Facebook", short: "FB" },
];
export const networkLabel = (key: SocialNetwork) => NETWORKS.find((n) => n.key === key)?.label ?? key;

export const POST_STATUS = {
  planned: { label: "Planeado", tone: "grey" },
  sending: { label: "Enviando", tone: "amber" },
  queued: { label: "En Buffer", tone: "navy" },
  inbox: { label: "En tu TikTok", tone: "amber" },
  published: { label: "Publicado", tone: "green" },
  failed: { label: "Falló", tone: "red" },
} as const;

export const TIME_ZONE = "Europe/Madrid";

/** A moment as its "YYYY-MM-DD" day and "HH:mm" time in Spain. */
export function spainTime(date: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** The moment meant by a day and a time in Spain, or null if they aren't valid. */
export function fromSpainTime(day: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const wall = Date.parse(`${day}T${time}:00Z`);
  if (Number.isNaN(wall)) return null;
  // How far Spain's clock is from UTC at that moment (twice, for the days the clocks change).
  const offset = (at: number) => {
    const s = spainTime(new Date(at));
    return Date.parse(`${s.day}T${s.time}:00Z`) - at;
  };
  return new Date(wall - offset(wall - offset(wall)));
}
