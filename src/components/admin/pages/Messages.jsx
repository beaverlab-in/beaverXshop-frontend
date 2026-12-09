"use client";

import { useState } from "react";
import { DataTable, ErrorBanner, FilterBar, PageHeader, Pagination, Panel, formatDateTime } from "@/components/admin/ui";
import Button from "@/components/ui/Button";
import { Badge } from "@/components/ui/Layout";
import useAdminList from "@/hooks/useAdminList";
import { admin } from "@/lib/client/adminApi";
import { formatMobile } from "@/lib/validation";
import { useToast } from "@/providers/ToastProvider";

const sel = "h-10 rounded-md border border-line bg-surface px-3 text-sm focus:border-brand focus:outline-none focus:ring-3 focus:ring-focus/25";

/** Messages sent through the website's contact form. Staff read them here, reply by phone or email, then mark them done. */
export default function Messages() {
  const toast = useToast();
  const [status, setStatus] = useState("open");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState("");
  const { data, meta, loading, error, reload } = useAdminList("/messages", { status, page });

  async function setDone(m, next) {
    setBusyId(m.id);
    try {
      await admin.patch(`/messages/${m.id}`, { status: next });
      reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusyId("");
    }
  }

  return (
    <>
      <PageHeader title="Messages" description="Messages sent through the Contact page. Reply by phone or email, then mark the message as done." />
      <ErrorBanner error={error} onRetry={reload} />
      <Panel padded={false}>
        <FilterBar>
          <label className="text-xs font-medium text-muted">Show
            <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={`${sel} mt-1 block`}>
              <option value="open">Waiting for a reply</option>
              <option value="closed">Done</option>
              <option value="">All</option>
            </select>
          </label>
        </FilterBar>
        <DataTable
          caption="Contact messages"
          rows={data}
          loading={loading}
          empty={status === "open" ? "No messages are waiting. All caught up." : "No messages."}
          columns={[
            { key: "name", header: "From", render: (m) => <><span className="font-semibold">{m.name}</span><br /><span className="text-xs text-muted">{[m.mobile && formatMobile(m.mobile), m.email].filter(Boolean).join(" · ")}</span></> },
            { key: "message", header: "Message", render: (m) => <p className="max-w-xl whitespace-pre-wrap">{m.message}</p> },
            { key: "createdAt", header: "Received", render: (m) => formatDateTime(m.createdAt) },
            { key: "status", header: "Status", render: (m) => <Badge tone={m.status === "open" ? "warning" : "success"}>{m.status === "open" ? "Waiting" : "Done"}</Badge> },
            { key: "actions", header: "", render: (m) => <Button size="sm" variant="secondary" loading={busyId === m.id} onClick={() => setDone(m, m.status === "open" ? "closed" : "open")}>{m.status === "open" ? "Mark done" : "Reopen"}</Button> },
          ]}
        />
        <Pagination meta={meta} onPage={setPage} />
      </Panel>
    </>
  );
}
