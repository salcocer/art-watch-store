import type { Metadata } from "next";
import { ProductBuy } from "@/components/add-to-cart";
import { findProduct } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Bespoke",
  description: "Commission a watch with your own idea painted on the dial.",
};

const STEPS = [
  { title: "Tell us your idea", text: "Choose your watch, then describe your idea at checkout. A pet, a place, a painting, a color story." },
  { title: "Approve the sketch", text: "Within three days we email you a sketch. Ask for changes until it's right." },
  { title: "We paint it", text: "Two to three weeks of painting, varnishing and testing, then it ships to you." },
];

export default function BespokePage() {
  const product = findProduct("bespoke")!;
  return (
    <>
      <section className="section bespoke-hero">
        <div className="wrap narrow center">
          <p className="eyebrow">Bespoke</p>
          <h1>
            Your idea, <em>painted by hand</em>
          </h1>
          <p className="lede">A watch that only exists because you asked for it.</p>
        </div>
        <div className="wrap">
          <ol className="steps steps-3">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="step-num">0{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="section section-alt">
        <div className="wrap">
          <ProductBuy product={product} />
        </div>
      </section>
    </>
  );
}
