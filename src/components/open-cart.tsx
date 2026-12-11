"use client";

import { useEffect } from "react";
import { cart } from "@/lib/cart";

/** Opens the cart drawer, e.g. when a customer comes back from checkout. */
export function OpenCart() {
  useEffect(() => cart.open(), []);
  return null;
}
