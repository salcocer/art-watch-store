import Link from "next/link";

export default function NotFound() {
  return (
    <section className="section">
      <div className="wrap narrow center">
        <p className="eyebrow">404</p>
        <h1>This page wandered off</h1>
        <p className="lede">The link may be old, or the design may have sold out.</p>
        <Link className="btn" href="/shop">Shop the watches</Link>
      </div>
    </section>
  );
}
