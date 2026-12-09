import { Badge } from "@/components/ui/Layout";
import { ORDER_PROGRESS, ORDER_STATUS, PAYMENT_STATUS } from "@/lib/constants";
import { trackerSteps } from "@/lib/orderTracking";

const dateFmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });
const dayFmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" });

export const formatDateTime = (iso) => (iso ? dateFmt.format(new Date(iso)) : "");
export const formatDay = (iso) => (iso ? dayFmt.format(new Date(iso)) : "");

export function StatusBadge({ status }) {
  const meta = ORDER_STATUS[status] ?? { label: status, tone: "neutral" };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

/** Pass the whole `order` (customer view) to show refund progress and "not charged"; `status` alone shows the plain payment status. */
export function PaymentBadge({ status, order }) {
  let meta = PAYMENT_STATUS[status] ?? { label: status, tone: "neutral" };
  if (order) {
    const refundPending = order.refundDuePaise > 0 || (order.refunds ?? []).some((r) => r.status === "pending");
    if (refundPending) meta = { label: "Refund in progress", tone: "warning" };
    else if (order.status === "cancelled" && ["pending", "cod_pending", "failed"].includes(order.paymentStatus)) meta = { label: "Not charged", tone: "neutral" };
  }
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

/** Horizontal progress through the delivery journey (hidden for cancelled/returned orders). */
export function OrderProgress({ status }) {
  const index = ORDER_PROGRESS.indexOf(status);
  if (index < 0) return null;
  return (
    <ol className="grid grid-cols-3 gap-y-5 sm:grid-cols-6" aria-label="Order progress">
      {ORDER_PROGRESS.map((step, i) => {
        const done = i <= index;
        return (
          <li key={step} className="relative flex flex-col items-center text-center" aria-current={i === index ? "step" : undefined}>
            <span className={`grid size-8 place-items-center rounded-full text-sm font-bold ${done ? "bg-brand text-white" : "bg-subtle text-muted"}`}>
              {done ? "✓" : i + 1}
            </span>
            <span className={`mt-2 text-xs font-medium sm:text-sm ${done ? "text-ink" : "text-muted"}`}>{ORDER_STATUS[step].label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function Timeline({ events }) {
  const sorted = [...events].sort((a, b) => new Date(b.at) - new Date(a.at));
  return (
    <ol className="relative space-y-5 border-l-2 border-line pl-6">
      {sorted.map((e, i) => (
        <li key={`${e.at}-${i}`} className="relative">
          <span className={`absolute top-1 -left-[1.95rem] size-3 rounded-full ring-4 ring-surface ${i === 0 ? "bg-brand" : "bg-line"}`} aria-hidden="true" />
          <p className="font-semibold">{ORDER_STATUS[e.status]?.label ?? e.status}</p>
          {e.note && <p className="text-sm text-muted">{e.note}</p>}
          <p className="text-xs text-muted">{formatDateTime(e.at)}</p>
        </li>
      ))}
    </ol>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Order tracking (vertical, oldest first, like marketplace order pages): every stage of the journey is listed, finished
// ones are ticked with the time they happened, the one in progress is highlighted and the rest are greyed out.
// The raw event log stays available under "See all updates".
// ---------------------------------------------------------------------------------------------------------------------
const DOT = {
  done: "bg-success text-white",
  active: "bg-brand text-white",
  stopped: "bg-danger text-white",
  upcoming: "border-2 border-line bg-surface text-transparent",
};

export function OrderTracker({ order }) {
  const steps = trackerSteps(order);
  const log = order.timeline ?? [];
  return (
    <div>
      <ol className="m-0 list-none p-0" aria-label="Order tracking">
        {steps.map((s, i) => {
          const last = i === steps.length - 1;
          const next = steps[i + 1];
          const lineDone = s.state === "done" && next && next.state !== "upcoming" && next.state !== "stopped";
          return (
            <li key={s.key} className={`relative pl-11 ${last ? "" : "pb-7"}`} aria-current={s.latest || s.state === "active" ? "step" : undefined}>
              {!last && <span aria-hidden="true" className={`absolute top-7 bottom-0 left-[0.8rem] w-0.5 ${lineDone ? "bg-success" : "bg-line"}`} />}
              <span aria-hidden="true" className={`absolute top-0 left-0 grid size-7 place-items-center rounded-full text-sm font-bold ${DOT[s.state]} ${s.latest ? "ring-4 ring-success/25" : s.state === "active" ? "ring-4 ring-brand/20" : ""}`}>
                {s.state === "done" ? "✓" : s.state === "stopped" ? "✕" : s.state === "active" ? <span className="size-2 rounded-full bg-white" /> : "·"}
              </span>
              <p className={`font-semibold ${s.state === "upcoming" ? "text-muted" : s.state === "stopped" ? "text-danger-ink" : "text-ink"}`}>
                {s.label}
                <span className="sr-only">{{ done: " (done)", active: " (in progress)", upcoming: " (not yet)", stopped: "" }[s.state]}</span>
              </p>
              {s.at && <p className="text-sm text-muted">{formatDateTime(s.at)}</p>}
              {s.notes.map((n) => (
                <p key={n} className="text-sm text-ink/80">{n}</p>
              ))}
            </li>
          );
        })}
      </ol>
      {log.length > 0 && (
        <details className="mt-6 border-t border-line pt-4">
          <summary className="cursor-pointer text-sm font-semibold text-brand underline-offset-4 hover:underline">See all updates</summary>
          <div className="mt-4">
            <Timeline events={log} />
          </div>
        </details>
      )}
    </div>
  );
}
