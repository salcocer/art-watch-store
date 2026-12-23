"use client";

import { useState } from "react";
import { ActionForm } from "@/components/admin/action-form";
import { Preview } from "@/components/admin/social-content";
import type { SocialNetwork } from "@/db/schema";
import { NETWORKS } from "@/lib/social";
import { schedulePosts } from "../actions";

export type Option = {
  id: number;
  product: string;
  title: string;
  kind: "reel" | "carousel";
  media: string[];
  cover: string | null;
  captions: Record<SocialNetwork, string>;
};

export type AccountOption = { id: number; network: SocialNetwork; name: string; error: string | null };

export function ScheduleForm({
  options,
  chosen,
  accounts,
  inBuffer,
  day,
}: {
  options: Option[];
  chosen: number;
  accounts: AccountOption[];
  /** The account Buffer publishes on, per network. */
  inBuffer: Partial<Record<SocialNetwork, string>>;
  day: string;
}) {
  const [id, setId] = useState(chosen);
  const content = options.find((o) => o.id === id)!;
  return (
    <div className="a-grid a-grid-side">
      <ActionForm action={schedulePosts} submit="Programar">
        <label className="a-field">
          <span>Qué se publica</span>
          <select name="contentId" value={id} onChange={(e) => setId(Number(e.target.value))}>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.product} · {o.title}
              </option>
            ))}
          </select>
        </label>
        <div className="a-form-row">
          <label className="a-field">
            <span>Día</span>
            <input type="date" name="day" defaultValue={day} required />
          </label>
          <label className="a-field">
            <span>Hora (España)</span>
            <input type="time" name="time" defaultValue="19:00" required />
          </label>
        </div>
        {NETWORKS.map((n) => {
          const own = accounts.filter((a) => a.network === n.key);
          return (
            <div className="a-field" key={n.key}>
              <strong>{n.label}</strong>
              {own.map((a) => (
                <label className="a-check" key={a.id}>
                  <input type="checkbox" name={`on_account_${a.id}`} defaultChecked={!a.error} disabled={Boolean(a.error)} /> {a.name}
                  {a.error && <span className="a-small a-muted">hay que volver a conectarla</span>}
                </label>
              ))}
              {(inBuffer[n.key] || !own.length) && (
                // Unticked next to an own account: it may be the same one, and it would go out twice.
                <label className="a-check">
                  <input type="checkbox" name={`on_${n.key}`} defaultChecked={!own.length} /> {inBuffer[n.key] ? `${inBuffer[n.key]} (por Buffer)` : n.label}
                </label>
              )}
              {/* Keyed by the piece, so the text changes with it. */}
              <textarea key={id} name={`text_${n.key}`} rows={4} defaultValue={content.captions[n.key]} aria-label={`Texto para ${n.label}`} />
            </div>
          );
        })}
      </ActionForm>
      <div>
        <Preview key={id} content={content} />
      </div>
    </div>
  );
}
