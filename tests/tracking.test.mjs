import assert from "node:assert/strict";
import test from "node:test";
import { trackerSteps } from "../src/lib/orderTracking.js";

const at = (n) => new Date(Date.UTC(2026, 11, 9, 5, n)).toISOString();
const order = (status, events, extra = {}) => ({ status, createdAt: at(0), timeline: events.map(([s, n, note], i) => ({ status: s, note, at: at(n ?? i) })), ...extra });
const view = (o) => trackerSteps(o).map((s) => `${s.label}:${s.state}`);

test("a shipped order lists every stage: finished ones ticked, the rest still to come", () => {
  const steps = trackerSteps(order("shipped", [["pending_payment", 0, "Order created."], ["confirmed", 1, "Payment received."], ["processing", 2, "done"], ["packed", 3], ["shipped", 4]]));
  assert.deepEqual(steps.map((s) => `${s.label}:${s.state}`), ["Order confirmed:done", "Packed:done", "Shipped:done", "Out for delivery:upcoming", "Delivered:upcoming"]);
  assert.equal(steps[2].latest, true);
  assert.equal(steps[1].latest, false);
  assert.equal(steps[3].at, null); // no time shown for a stage that has not happened
  assert.deepEqual(steps[0].notes, ["Payment received."]);
  assert.equal(steps[1].at, at(3)); // "Packed" shows when it was packed, not when processing began
});

test("an unpaid online order shows 'Order placed' waiting for payment", () => {
  const steps = trackerSteps(order("pending_payment", [["pending_payment", 0, "Order created."]]));
  assert.deepEqual(steps.map((s) => `${s.label}:${s.state}`), ["Order placed:active"]);
  assert.deepEqual(steps[0].notes, ["Waiting for payment."]);
});

test("while processing, 'Packed' is the stage in progress", () => {
  assert.deepEqual(view(order("processing", [["confirmed"], ["processing"]])), ["Order confirmed:done", "Packed:active", "Shipped:upcoming", "Out for delivery:upcoming", "Delivered:upcoming"]);
});

test("a cancelled order stops where it was and ends in a red 'Cancelled'", () => {
  const steps = trackerSteps(order("cancelled", [["confirmed"], ["processing"], ["cancelled", 5, "Customer asked"]]));
  assert.deepEqual(steps.map((s) => `${s.label}:${s.state}`), ["Order confirmed:done", "Cancelled:stopped"]);
  assert.deepEqual(steps[1].notes, ["Customer asked"]);
  assert.equal(steps.some((s) => s.latest), false);
});

test("an unpaid order that is cancelled shows placed, then cancelled", () => {
  assert.deepEqual(view(order("cancelled", [["pending_payment"], ["cancelled", 3, "Payment was not completed in time."]])), ["Order placed:done", "Cancelled:stopped"]);
});

test("a returned order shows the whole delivery and then the return steps", () => {
  const steps = view(order("returned", [["confirmed"], ["processing"], ["packed"], ["shipped"], ["delivered"], ["return_requested"], ["returned"]]));
  assert.deepEqual(steps, ["Order confirmed:done", "Packed:done", "Shipped:done", "Out for delivery:done", "Delivered:done", "Return requested:done", "Returned:done"]);
});

test("a delivered cash-on-delivery order has every stage finished", () => {
  assert.deepEqual(view(order("delivered", [["confirmed"], ["shipped"], ["out_for_delivery"], ["delivered"]])).every((s) => s.endsWith(":done")), true);
});
