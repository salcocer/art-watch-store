"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { moveCard } from "./actions";

export type Job = {
  id: number;
  number: string;
  column: string;
  customer: string;
  items: string;
  photo: string | null;
  daysLeft: number | null;
  gift: boolean;
  commission: boolean;
  assignee: string | null;
};

/** Drag cards between columns (or use the arrows on a phone). */
export function Board({ columns, jobs }: { columns: { key: string; label: string }[]; jobs: Job[] }) {
  const [optimistic, move] = useOptimistic(jobs, (state, { id, column }: { id: number; column: string }) => state.map((j) => (j.id === id ? { ...j, column } : j)));
  const [, start] = useTransition();
  const [over, setOver] = useState<string | null>(null);
  const [error, setError] = useState("");

  function go(id: number, column: string) {
    start(async () => {
      move({ id, column });
      const res = await moveCard(id, column);
      if (res && "error" in res && res.error) setError(res.error);
    });
  }

  return (
    <>
      {error && <p className="a-note a-note-error">{error}</p>}
      <div className="a-board">
        {columns.map((col, ci) => {
          const list = optimistic.filter((j) => j.column === col.key);
          return (
            <section
              key={col.key}
              className={`a-col${over === col.key ? " is-over" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(col.key);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                const id = Number(e.dataTransfer.getData("text/plain"));
                if (id && optimistic.find((j) => j.id === id)?.column !== col.key) go(id, col.key);
              }}
            >
              <h2>
                {col.label} <span className="a-muted">{list.length}</span>
              </h2>
              {list.map((j) => (
                <article
                  key={j.id}
                  className={`a-job${j.daysLeft !== null && j.daysLeft < 0 ? " is-late" : j.daysLeft !== null && j.daysLeft <= 2 ? " is-soon" : ""}`}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", String(j.id))}
                >
                  <div className="a-job-top">
                    <Link href={`/admin/orders/${j.id}`} className="a-row-link">
                      {j.number}
                    </Link>
                    <span className="a-small">
                      {j.daysLeft === null ? "" : j.daysLeft < 0 ? `${-j.daysLeft} d tarde` : `${j.daysLeft} d`}
                    </span>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element -- order photo */}
                  {j.photo && <img src={j.photo} alt="" />}
                  <span className="a-small">{j.items}</span>
                  <span className="a-small a-muted">
                    {j.customer}
                    {j.assignee ? ` · ${j.assignee}` : ""}
                  </span>
                  <div className="a-actions">
                    {j.commission && <span className="a-badge a-badge-navy">Encargo</span>}
                    {j.gift && <span className="a-badge a-badge-amber">Regalo</span>}
                  </div>
                  <div className="a-job-moves">
                    <button type="button" className="a-btn a-btn-sm" disabled={ci === 0} onClick={() => go(j.id, columns[ci - 1]!.key)} aria-label="Fase anterior">
                      ←
                    </button>
                    <button type="button" className="a-btn a-btn-sm" disabled={ci === columns.length - 1} onClick={() => go(j.id, columns[ci + 1]!.key)} aria-label="Fase siguiente">
                      →
                    </button>
                  </div>
                </article>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}
