import Link from "next/link";

// Small building blocks shared by the admin pages.

export function PageHead({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="a-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="a-actions">{children}</div>}
    </header>
  );
}

export function Badge({ tone = "grey", children }: { tone?: string; children: React.ReactNode }) {
  return <span className={`a-badge a-badge-${tone}`}>{children}</span>;
}

export function Card({ title, action, children, className }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`a-card${className ? ` ${className}` : ""}`}>
      {(title || action) && (
        <header>
          {title && <h2>{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="a-empty">{children}</p>;
}

export function Tabs({ tabs, current }: { tabs: { href: string; label: string; key: string }[]; current: string }) {
  return (
    <nav className="a-tabs">
      {tabs.map((t) => (
        <Link key={t.key} href={t.href} aria-current={t.key === current ? "page" : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** A product photo or a neutral square when there's none. */
export function Thumb({ src, alt = "", large }: { src?: string | null; alt?: string; large?: boolean }) {
  const cls = `a-thumb${large ? " a-thumb-lg" : ""}`;
  // eslint-disable-next-line @next/next/no-img-element -- small admin thumbnails, any origin
  return src ? <img className={cls} src={src} alt={alt} loading="lazy" /> : <span className={cls} style={{ display: "inline-block" }} />;
}

export function Notice({ tone = "info", children }: { tone?: "info" | "ok" | "error" | "warn"; children: React.ReactNode }) {
  const cls = tone === "warn" ? "a-note" : `a-note a-note-${tone}`;
  return <p className={cls}>{children}</p>;
}
