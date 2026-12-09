"use client";

import Link from "next/link";
import { useState } from "react";
import { Card } from "@/components/ui/Layout";
import Button from "@/components/ui/Button";
import { ErrorState, Skeleton } from "@/components/ui/States";
import { ArrowLeftIcon, DownloadIcon, ExternalIcon } from "@/components/ui/Icons";
import ProductImage from "@/components/product/ProductImage";
import OrderTotals from "@/components/cart/OrderTotals";
import { AddressText } from "@/components/account/AddressBits";
import { OrderProgress, PaymentBadge, StatusBadge, Timeline, formatDateTime } from "@/components/account/OrderBits";
import useAsync from "@/hooks/useAsync";
import { cancelMyOrder, creditNoteUrl, getOrder, invoiceUrl } from "@/lib/client/accountApi";
import { useToast } from "@/providers/ToastProvider";
import { formatINR } from "@/lib/money";

export default function OrderDetail({ orderNumber }) {
  const { data: order, error, loading, reload } = useAsync(() => getOrder(orderNumber), [orderNumber]);
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  async function cancel() {
    setCancelling(true);
    try {
      await cancelMyOrder(orderNumber);
      toast.success("Your order has been cancelled.");
      setConfirming(false);
      reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setCancelling(false);
    }
  }

  if (loading && !order) return <Skeleton className="h-96" />;
  if (error) {
    return (
      <ErrorState
        title={error.status === 404 ? "Order not found" : "Couldn't load this order"}
        description={error.message}
        onRetry={error.status === 404 ? undefined : reload}
      />
    );
  }

  const invoice = order.invoiceAvailable ? invoiceUrl(order.orderNumber) : null;
  const creditNote = order.creditNoteAvailable ? creditNoteUrl(order.orderNumber) : null;
  const refunds = order.refunds ?? [];
  const refundDue = order.refundDuePaise ?? 0;
  const notCharged = order.status === "cancelled" && ["pending", "cod_pending", "failed"].includes(order.paymentStatus);

  return (
    <div className="space-y-6">
      <Link href="/account/orders" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand underline-offset-4 hover:underline">
        <ArrowLeftIcon className="size-4" /> All orders
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Order</p>
          <h1 className="text-3xl font-bold tabular-nums">{order.orderNumber}</h1>
          <p className="text-muted">Placed on {formatDateTime(order.createdAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status={order.status} />
          <PaymentBadge status={order.paymentStatus} order={order} />
        </div>
      </div>

      {order.demo && (
        <p className="rounded-md border border-warning/40 bg-warning/10 p-3 text-sm" role="note">
          <strong>Demo order.</strong> Created in demo mode. No payment was taken and nothing will be shipped.
        </p>
      )}

      {order.canCancel && !order.demo && (
        <Card className="p-6">
          {confirming ? (
            <div className="space-y-3">
              <p className="font-semibold">Cancel this order?</p>
              <p className="text-sm text-muted">
                {order.paymentStatus === "paid" ? "The full amount will be refunded to your original payment method within 5 to 7 working days." : "You have not been charged, so there is nothing to refund."}
              </p>
              <div className="flex flex-wrap gap-3">
                <Button variant="secondary" onClick={cancel} loading={cancelling}>Yes, cancel my order</Button>
                <Button variant="ghost" onClick={() => setConfirming(false)} disabled={cancelling}>Keep my order</Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">Changed your mind? You can cancel until we start processing it.</p>
              <Button variant="secondary" onClick={() => setConfirming(true)}>Cancel order</Button>
            </div>
          )}
        </Card>
      )}

      <Card className="p-6">
        <OrderProgress status={order.status} />
        {order.shipment ? (
          <div className="mt-6 rounded-md bg-subtle p-4 text-sm">
            <p>
              <span className="text-muted">Courier:</span> <strong>{order.shipment.courierName}</strong>
            </p>
            <p>
              <span className="text-muted">Tracking number:</span> <strong className="tabular-nums">{order.shipment.trackingNumber}</strong>
            </p>
            {order.shipment.trackingUrl && (
              <a href={order.shipment.trackingUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 font-semibold text-brand underline underline-offset-4">
                Track with courier <ExternalIcon className="size-4" />
              </a>
            )}
          </div>
        ) : (
          !["cancelled", "refunded", "returned"].includes(order.status) && (
            <p className="mt-6 text-sm text-muted">Tracking details will appear here once your order has shipped.</p>
          )
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-6">
          <h2 className="mb-4 text-xl font-bold">Items</h2>
          <ul className="divide-y divide-line">
            {order.items.map((item) => (
              <li key={item.slug} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                <div className="relative aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-md bg-subtle">
                  {item.image && <ProductImage image={{ ...item.image, alt: "" }} sizes="80px" />}
                </div>
                <div className="flex-1">
                  <p className="font-semibold">{item.title}</p>
                  <p className="text-sm text-muted tabular-nums">
                    {item.qty} × {formatINR(item.unitPricePaise)}
                  </p>
                </div>
                <p className="font-semibold tabular-nums">{formatINR(item.linePaise)}</p>
              </li>
            ))}
          </ul>
          <div className="mt-6 border-t border-line pt-5">
            <OrderTotals totals={order.totals} />
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="mb-3 text-xl font-bold">Delivery address</h2>
            <AddressText address={order.shippingAddress} />
          </Card>
          {(refunds.length > 0 || refundDue > 0 || notCharged) && (
            <Card className="p-6">
              <h2 className="mb-3 text-xl font-bold">Refund</h2>
              {notCharged && <p className="text-sm text-muted">This order was cancelled before any payment was taken. You have not been charged.</p>}
              {refunds.length > 0 && (
                <ul className="space-y-2 text-sm">
                  {refunds.map((r, i) => (
                    <li key={i} className="flex items-center justify-between gap-3">
                      <span>
                        <strong className="tabular-nums">{formatINR(r.amountPaise)}</strong>
                        <span className="text-muted"> · {formatDateTime(r.at)}</span>
                      </span>
                      <span className={r.status === "processed" ? "font-semibold text-success-ink" : "font-semibold text-warning-ink"}>{r.status === "processed" ? "Refunded" : "In progress"}</span>
                    </li>
                  ))}
                </ul>
              )}
              {refundDue > 0 && (
                <p className="mt-3 rounded-md bg-subtle p-3 text-sm">
                  <strong className="tabular-nums">{formatINR(refundDue)}</strong> is being refunded to your original payment method. It usually reaches your account within 5 to 7 working days.
                </p>
              )}
              {refunds.some((r) => r.status === "pending") && <p className="mt-3 text-sm text-muted">Banks can take a few working days to show a refund.</p>}
            </Card>
          )}
          <Card className="p-6">
            <h2 className="mb-3 text-xl font-bold">{creditNote ? "Invoice and credit note" : "Invoice"}</h2>
            {invoice ? (
              <div className="space-y-3">
                {order.invoiceCancelled && <p className="text-sm text-muted">This order was cancelled, so its invoice has been cancelled too. The copy below is marked as cancelled.</p>}
                <Button href={invoice} variant="secondary" target="_blank" rel="noopener">
                  <DownloadIcon className="size-4" /> {order.invoiceCancelled ? "Download cancelled invoice (PDF)" : "Download invoice (PDF)"}
                </Button>
                {creditNote && (
                  <>
                    <p className="text-sm text-muted">A credit note was issued against this invoice.</p>
                    <Button href={creditNote} variant="secondary" target="_blank" rel="noopener">
                      <DownloadIcon className="size-4" /> Download credit note (PDF)
                    </Button>
                  </>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted">{order.status === "cancelled" ? "No invoice was issued for this order." : "Your GST invoice will be available here once it has been issued."}</p>
            )}
          </Card>
          <Card className="p-6">
            <h2 className="mb-5 text-xl font-bold">Order timeline</h2>
            <Timeline events={order.timeline} />
          </Card>
        </div>
      </div>
    </div>
  );
}
