import Link from "next/link";
import type { socialContent } from "@/db/schema";

type Content = typeof socialContent.$inferSelect;

/** A piece's video or first image. */
export function Preview({ content, controls = true }: { content: Pick<Content, "kind" | "media" | "cover" | "title">; controls?: boolean }) {
  if (content.kind === "reel" && controls)
    return <video className="a-preview" src={content.media[0]} poster={content.cover ?? undefined} controls preload="none" playsInline />;
  // eslint-disable-next-line @next/next/no-img-element -- admin preview of an upload
  return <img className="a-preview" src={content.cover ?? content.media[0]} alt={content.title} loading="lazy" />;
}

/** The reels and carousel saved with a product. */
export function ContentList({ content, canSchedule }: { content: Content[]; canSchedule: boolean }) {
  if (!content.length) return null;
  return (
    <div className="a-pieces">
      {content.map((c) => (
        <figure key={c.id}>
          <Preview content={c} />
          <figcaption>
            <strong>{c.title}</strong>
            <span className="a-small a-muted">{c.kind === "reel" ? "Vídeo" : `${c.media.length} imágenes`}</span>
            <span className="a-actions">
              {canSchedule && (
                <Link className="a-btn a-btn-sm a-btn-primary" href={`/admin/social/new?content=${c.id}`}>
                  Programar
                </Link>
              )}
              {c.media.map((url, i) => (
                <a key={url} className="a-small" href={url} download target="_blank">
                  {c.media.length > 1 ? i + 1 : "Descargar"}
                </a>
              ))}
            </span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
