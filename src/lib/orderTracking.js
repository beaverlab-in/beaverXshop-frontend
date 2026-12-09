// Decides which stages the order tracker draws, and which are finished, in progress or still to come.
const TRACK_STEPS = [
  { key: "confirmed", label: "Order confirmed", statuses: ["confirmed"] },
  { key: "packed", label: "Packed", statuses: ["processing", "packed"] },
  { key: "shipped", label: "Shipped", statuses: ["shipped"] },
  { key: "out_for_delivery", label: "Out for delivery", statuses: ["out_for_delivery"] },
  { key: "delivered", label: "Delivered", statuses: ["delivered"] },
];
// How many steps are finished for each status (index of the last finished step).
const FINISHED = { pending_payment: -1, confirmed: 0, processing: 0, packed: 1, shipped: 2, out_for_delivery: 3, delivered: 4, return_requested: 4, returned: 4, refunded: 4 };
const AFTER_DELIVERY = [
  { status: "return_requested", label: "Return requested" },
  { status: "returned", label: "Returned" },
  { status: "refunded", label: "Refunded" },
];

/** Turns an order (customer or admin view) into the list of steps to draw. */
export function trackerSteps(order) {
  const events = [...(order.timeline ?? [])].sort((a, b) => new Date(a.at) - new Date(b.at));
  const find = (statuses) => events.filter((e) => statuses.includes(e.status));
  const notesOf = (list) => [...new Set(list.map((e) => e.note).filter(Boolean))];
  const cancelled = order.status === "cancelled";
  const finished = cancelled ? Math.max(-1, ...events.map((e) => (TRACK_STEPS.some((s) => s.statuses.includes(e.status)) ? FINISHED[e.status] ?? -1 : -1))) : FINISHED[order.status] ?? -1;
  const steps = [];

  if (order.status === "pending_payment" || (cancelled && finished < 0)) {
    const placed = find(["pending_payment"]);
    steps.push({
      key: "placed",
      label: "Order placed",
      state: cancelled ? "done" : "active",
      at: placed[0]?.at ?? order.createdAt,
      notes: cancelled ? [] : ["Waiting for payment."],
    });
  } else {
    TRACK_STEPS.forEach((s, i) => {
      if (cancelled && i > finished) return; // a cancelled order never reaches these
      const own = find(s.statuses);
      const state = i <= finished ? "done" : order.status === "processing" && s.key === "packed" ? "active" : "upcoming";
      const reached = state !== "upcoming" ? own : [];
      const packedEvent = s.key === "packed" ? own.find((e) => e.status === "packed") ?? own[0] : own.at(-1);
      steps.push({
        key: s.key,
        label: s.label,
        state,
        at: state === "upcoming" ? null : packedEvent?.at ?? null,
        notes: state === "active" ? ["Being prepared for dispatch."] : notesOf(reached),
      });
    });
  }

  if (!cancelled) {
    AFTER_DELIVERY.forEach((s) => {
      const own = find([s.status]);
      if (own.length) steps.push({ key: s.status, label: s.label, state: "done", at: own.at(-1).at, notes: notesOf(own) });
    });
  } else {
    const own = find(["cancelled"]);
    steps.push({ key: "cancelled", label: "Cancelled", state: "stopped", at: own.at(-1)?.at ?? order.cancelledAt ?? null, notes: notesOf(own) });
  }

  // The newest finished step is the one to emphasise.
  const lastDone = steps.map((s) => s.state).lastIndexOf("done");
  return steps.map((s, i) => ({ ...s, latest: i === lastDone && !steps.some((x) => x.state === "stopped") }));
}
