"use client";

import { useEffect } from "react";
import { cart } from "@/lib/cart";

/** Empties the cart once, after a paid checkout. */
export function ClearCart() {
  useEffect(() => cart.clear(), []);
  return null;
}
