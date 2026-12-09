"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getQuoteAction } from "@/app/actions/quote";
import { apiFetch } from "@/lib/client/api";
import { DATA_SOURCE } from "@/lib/env";

async function priceCart(input) {
  if (DATA_SOURCE !== "api") return getQuoteAction(input);
  try {
    const items = input.items.map((i) => ({ slug: i.slug, qty: i.qty }));
    return { ok: true, quote: await apiFetch("/checkout/quote", { method: "POST", body: { items, couponCode: input.couponCode, paymentMethod: input.paymentMethod } }) };
  } catch (e) {
    return { ok: false, message: e.message || "We couldn't update your cart right now. Please try again." };
  }
}

/**
 * Prices the cart on the server. With the real backend the browser asks the API itself (so the shopper's own session
 * is used for coupon limits and the rate limit is per shopper); sample mode uses a Server Action. Keeps the previous quote on screen while a new one
 * loads so totals don't flicker. Late responses from older requests are ignored.
 */
export default function useQuote({ items, couponCode = "", paymentMethod = "online", enabled = true }) {
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestId = useRef(0);
  const key = JSON.stringify({ items, couponCode, paymentMethod });
  const isEmpty = items.length === 0;

  const run = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    const result = await priceCart(JSON.parse(key));
    if (id !== requestId.current) return;
    if (result.ok) {
      setQuote(result.quote);
      setError("");
    } else {
      setError(result.message);
    }
    setLoading(false);
  }, [key]);

  useEffect(() => {
    if (!enabled || isEmpty) {
      requestId.current++; // drop any in-flight response
      return;
    }
    const t = setTimeout(run, 200);
    return () => clearTimeout(t);
  }, [enabled, isEmpty, run]);

  return { quote: isEmpty ? null : quote, loading: !isEmpty && loading, error, refresh: run };
}
