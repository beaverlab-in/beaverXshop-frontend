import Link from "next/link";
import { BRAND_NAME, LOGO_URL } from "@/lib/env";

/** Placeholder mark, used until a logo is uploaded in Admin > Settings > Company (or NEXT_PUBLIC_LOGO_URL is set). */
function Mark({ className = "size-9" }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="16" fill="#2563EB" />
      <path d="M20 16h14a9 9 0 0 1 0 16H20zM20 32h16a8 8 0 0 1 0 16H20z" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinejoin="round" />
      <circle cx="46" cy="18" r="4" fill="#F59E0B" />
    </svg>
  );
}

export default function Logo({ inverted = false, className = "", src }) {
  const logo = src || LOGO_URL;
  return (
    <Link href="/" className={`inline-flex items-center gap-2.5 rounded-lg ${className}`} aria-label={`${BRAND_NAME} home`}>
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo URL is admin-configured and may be any host
        <img src={logo} alt="" className="size-9 rounded-lg object-contain" />
      ) : (
        <Mark />
      )}
      <span className={`text-base leading-tight font-bold tracking-tight min-[400px]:text-lg ${inverted ? "text-white" : "text-ink"}`}>
        {BRAND_NAME}
      </span>
    </Link>
  );
}
