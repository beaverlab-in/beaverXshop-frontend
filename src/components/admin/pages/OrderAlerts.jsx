"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorBanner, Panel } from "@/components/admin/ui";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import { Skeleton } from "@/components/ui/States";
import useAdminList from "@/hooks/useAdminList";
import { admin } from "@/lib/client/adminApi";
import { useAuth } from "@/providers/AuthProvider";
import { useToast } from "@/providers/ToastProvider";

const LISTS = [
  { key: "whatsappNumbers", title: "WhatsApp numbers", label: "Mobile number", type: "tel", placeholder: "9876543210", add: "Add number" },
  { key: "emails", title: "Email addresses", label: "Email", type: "email", placeholder: "orders@example.com", add: "Add email" },
  { key: "discordWebhooks", title: "Discord channels", label: "Webhook URL", type: "url", placeholder: "https://discord.com/api/webhooks/…", add: "Add webhook" },
];

function channelNote(key, data) {
  if (key === "emails" && !data.emailConfigured) return "Email is not set up on the server yet (Resend API key), so emails will be skipped.";
  if (key === "whatsappNumbers" && data.whatsappMode === "simulated") return "WhatsApp is in simulated mode: messages are recorded in History but not sent.";
  if (key === "whatsappNumbers" && data.whatsappMode === "not_configured") return "WhatsApp is selected but the Meta credentials are missing, so messages will be skipped.";
  if (key === "discordWebhooks") return "In Discord: channel settings → Integrations → Webhooks → Copy webhook URL. Use a private channel.";
  return "";
}

function Editor({ data, onSaved }) {
  const router = useRouter();
  const toast = useToast();
  const { signOut } = useAuth();
  const [form, setForm] = useState(() => Object.fromEntries(LISTS.map((l) => [l.key, data[l.key]])));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [needsReauth, setNeedsReauth] = useState(false);
  const [dirty, setDirty] = useState(false);

  const update = (key, values) => {
    setForm((f) => ({ ...f, [key]: values }));
    setDirty(true);
  };

  async function run(name, fn) {
    setBusy(name);
    setError("");
    setNeedsReauth(false);
    try {
      await fn();
    } catch (e) {
      if (e.code === "REAUTH_REQUIRED") setNeedsReauth(true);
      setError(e.fields ? Object.values(e.fields).join(" ") : e.message);
    } finally {
      setBusy("");
    }
  }

  const save = () =>
    run("save", async () => {
      const body = Object.fromEntries(LISTS.map((l) => [l.key, form[l.key].map((v) => v.trim()).filter(Boolean)]));
      const saved = await admin.put("/notifications/recipients", body);
      setForm(Object.fromEntries(LISTS.map((l) => [l.key, saved[l.key]])));
      setDirty(false);
      toast.success("Recipients saved.");
    });

  const test = () =>
    run("test", async () => {
      const { queued } = await admin.post("/notifications/recipients/test");
      toast.success(`Test alert queued for ${queued} recipient(s). Check History for the result.`);
      onSaved();
    });

  return (
    <>
      <p className="mb-4 max-w-3xl text-sm text-muted">
        Everyone listed here is told about each new order: cash on delivery as soon as it is placed, online orders once paid. Alerts include the customer&apos;s name and phone number, so only add people who handle orders.
      </p>
      <div className="grid gap-4 xl:grid-cols-3">
        {LISTS.map((list) => (
          <Panel key={list.key} title={list.title}>
            {channelNote(list.key, data) && <p className="mb-3 text-xs text-muted">{channelNote(list.key, data)}</p>}
            <div className="space-y-3">
              {form[list.key].map((value, i) => (
                <div key={i} className="flex items-end gap-2">
                  <Field className="min-w-0 flex-1" label={`${list.label} ${i + 1}`} type={list.type} placeholder={list.placeholder} value={value} onChange={(e) => update(list.key, form[list.key].map((v, j) => (j === i ? e.target.value : v)))} />
                  <Button size="sm" variant="ghost" className="text-danger hover:bg-danger/10" aria-label={`Remove ${list.label.toLowerCase()} ${i + 1}`} onClick={() => update(list.key, form[list.key].filter((_, j) => j !== i))}>
                    Remove
                  </Button>
                </div>
              ))}
              {form[list.key].length === 0 && <p className="text-sm text-muted">None yet.</p>}
              {form[list.key].length < 10 && (
                <Button size="sm" variant="secondary" onClick={() => update(list.key, [...form[list.key], ""])}>
                  {list.add}
                </Button>
              )}
            </div>
          </Panel>
        ))}
      </div>
      {error && <p role="alert" className="mt-4 text-sm font-medium text-danger">{error}</p>}
      {needsReauth && (
        <div className="mt-3 rounded-md bg-warning/10 p-3 text-sm">
          For your security, changing recipients needs a fresh sign-in.{" "}
          <button type="button" className="font-semibold text-brand underline underline-offset-4" onClick={async () => { await signOut(); router.replace("/login?next=/admin/notifications"); }}>
            Sign in again
          </button>
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button onClick={save} loading={busy === "save"}>Save recipients</Button>
        <Button variant="secondary" onClick={test} loading={busy === "test"} disabled={dirty}>Send test alert</Button>
        {dirty && <span className="text-sm text-muted">Save before sending a test.</span>}
      </div>
    </>
  );
}

export default function OrderAlerts({ onSent }) {
  const { data, error, reload } = useAdminList("/notifications/recipients");
  if (!data) return error ? <ErrorBanner error={error} onRetry={reload} /> : <Skeleton className="h-64" />;
  return <Editor data={data} onSaved={onSent} />;
}
