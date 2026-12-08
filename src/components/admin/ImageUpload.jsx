"use client";

// Upload, replace and preview pictures in the admin panel. Files go to our API, which stores them (R2).
import { useRef, useState } from "react";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import { admin } from "@/lib/client/adminApi";
import { useToast } from "@/providers/ToastProvider";

const ACCEPT = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

/** What can be shown for a saved reference. A bare storage path has no address until the server resolves it. */
export const previewSrc = (key, url) => url || (/^(https?:\/\/|\/)/.test(key) ? key : "");

export function Thumb({ src, alt = "" }) {
  return (
    <span className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-md border border-line bg-subtle text-center text-xs text-muted">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- admin preview of whatever address was saved
        <img src={src} alt={alt} className="size-full object-contain" />
      ) : (
        "No preview"
      )}
    </span>
  );
}

/** Opens the file picker and uploads each chosen file. `area` is "products", "categories" or "branding". */
export function UploadButton({ area, multiple = false, onUploaded, children, ...props }) {
  const input = useRef(null);
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function pick(e) {
    const files = [...e.target.files];
    e.target.value = ""; // so the same file can be chosen again
    if (!files.length) return;
    setBusy(true);
    for (const file of files) {
      if (!ACCEPT.includes(file.type)) toast.error(`${file.name}: choose a JPG, PNG or WebP image.`);
      else if (file.size > MAX_BYTES) toast.error(`${file.name}: images must be 5 MB or smaller.`);
      else {
        try {
          onUploaded(await admin.post(`/media/${area}`, file));
        } catch (err) {
          toast.error(`${file.name}: ${err.message}`);
        }
      }
    }
    setBusy(false);
  }

  return (
    <>
      <Button size="sm" variant="secondary" loading={busy} onClick={() => input.current.click()} {...props}>
        {children}
      </Button>
      <input ref={input} type="file" accept={ACCEPT.join(",")} multiple={multiple} onChange={pick} className="hidden" data-upload={area} />
    </>
  );
}

/** One picture (category image, store logo): preview, upload or replace, remove, or paste a link. */
export function ImageField({ label, hint, area, value, url, onChange, error, className = "" }) {
  return (
    <div className={className}>
      <p className="mb-2 text-sm font-semibold">{label}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Thumb src={previewSrc(value, url)} />
        <UploadButton area={area} onUploaded={(file) => onChange(file.key, file.url)} aria-label={`${value ? "Replace" : "Upload"}: ${label}`}>
          {value ? "Replace" : "Upload"}
        </UploadButton>
        {value && (
          <Button size="sm" variant="ghost" onClick={() => onChange("", "")} aria-label={`Remove: ${label}`}>
            Remove
          </Button>
        )}
      </div>
      <Field label={`${label} link or storage path`} optional value={value} onChange={(e) => onChange(e.target.value, "")} error={error} hint={hint} className="mt-3" />
    </div>
  );
}
