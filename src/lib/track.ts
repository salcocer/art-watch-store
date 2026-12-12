"use client";

/** Counts an event for the admin's analytics. Anonymous, fire-and-forget. */
export function track(metric: "visit" | "view" | "add_to_cart" | "checkout_start", key = "") {
  try {
    const body = JSON.stringify({ metric, key });
    if (!navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/track", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true });
    }
  } catch {
    // Analytics never gets in the way.
  }
}

/** Once per browser tab session: where the visit came from. */
export function trackVisit() {
  try {
    if (sessionStorage.getItem("nanudi-visit")) return;
    sessionStorage.setItem("nanudi-visit", "1");
  } catch {
    return;
  }
  const params = new URLSearchParams(location.search);
  let source = params.get("utm_source") ?? "";
  if (!source && document.referrer) {
    try {
      const host = new URL(document.referrer).hostname.replace(/^www\./, "");
      source = host === location.hostname ? "" : host;
    } catch {}
  }
  track("visit", (source || "direct").toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 60));
}
