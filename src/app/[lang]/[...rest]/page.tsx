import { notFound } from "next/navigation";

// Any path that doesn't match a page shows the styled 404 in the right language.
export default function CatchAll() {
  notFound();
}
