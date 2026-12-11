import type { Metadata } from "next";
import { CollectionGrid } from "@/components/collection-grid";

export const metadata: Metadata = { title: "Collections" };

export default function CollectionsPage() {
  return (
    <section className="section">
      <div className="wrap">
        <div className="page-head">
          <p className="eyebrow">Collections</p>
          <h1>Find your world</h1>
          <p className="lede">Six themes, each painted in small runs.</p>
        </div>
        <CollectionGrid />
      </div>
    </section>
  );
}
