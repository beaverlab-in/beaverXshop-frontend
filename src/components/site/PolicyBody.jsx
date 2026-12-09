import Link from "next/link";

// A deliberately small, safe markdown renderer for staff-written legal text. It builds React elements (nothing is injected as HTML).
// Supports: # / ## / ### headings, paragraphs, "- " / "* " lists, "1. " lists, pipe tables, > quotes, --- rules,
// **bold**, *italic*, _italic_, `code` and [links](/path, https://…, mailto:…, tel:…).

const SAFE_LINK = /^(\/(?!\/)[^\s]*|#[^\s]*|https:\/\/[^\s]+|mailto:[^\s]+|tel:[^\s]+)$/;
const LINK_CLS = "font-medium text-brand underline underline-offset-4";
const INLINE = /\*\*(.+?)\*\*|\*([^*\s][^*]*?)\*|(?<![\w])_([^_]+)_(?![\w])|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;

function inline(text, keyBase = "i") {
  const parts = [];
  const re = new RegExp(INLINE.source, "g");
  let last = 0;
  let m;
  let n = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const key = `${keyBase}-${n++}`;
    if (m[1]) parts.push(<strong key={key}>{inline(m[1], key)}</strong>);
    else if (m[2] || m[3]) {
      const t = m[2] || m[3];
      parts.push(<em key={key} className={t.startsWith("[not provided") ? "rounded bg-warning/15 px-1 not-italic text-warning-ink" : ""}>{inline(t, key)}</em>);
    } else if (m[4]) parts.push(<code key={key} className="rounded bg-subtle px-1 py-0.5 text-[0.9em]">{m[4]}</code>);
    else if (SAFE_LINK.test(m[6])) {
      const href = m[6];
      parts.push(href.startsWith("/") ? <Link key={key} href={href} className={LINK_CLS}>{m[5]}</Link> : <a key={key} href={href} {...(href.startsWith("https:") ? { rel: "noopener noreferrer" } : {})} className={LINK_CLS}>{m[5]}</a>);
    } else parts.push(m[5]);
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
const isTableLine = (l) => l.trim().startsWith("|");
const isRule = (l) => /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l);
const isBullet = (l) => /^\s*[-*]\s+/.test(l);
const isOrdered = (l) => /^\s*\d+[.)]\s+/.test(l);
const isHeading = (l) => /^#{1,4}\s+/.test(l);
const isQuote = (l) => /^\s*>/.test(l);
const startsBlock = (l) => isTableLine(l) || isRule(l) || isBullet(l) || isOrdered(l) || isHeading(l) || isQuote(l);

function Table({ lines }) {
  const rows = lines.map(cells);
  const hasHeadRule = rows[1] && rows[1].every((c) => /^:?-{2,}:?$/.test(c));
  const head = rows[0];
  const body = rows.slice(hasHeadRule ? 2 : 1);
  return (
    <div className="overflow-x-auto rounded-md border border-line">
      <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
        <thead className="bg-subtle">
          <tr>{head.map((h, i) => <th key={i} scope="col" className="px-3 py-2 font-semibold">{inline(h, `h${i}`)}</th>)}</tr>
        </thead>
        <tbody>
          {body.map((r, i) => (
            <tr key={i} className="border-t border-line align-top">
              {r.map((c, j) => <td key={j} className="px-3 py-2">{inline(c, `c${i}-${j}`)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const HEADING_CLS = { 2: "pt-4 text-2xl font-bold", 3: "pt-2 text-xl font-semibold", 4: "pt-1 text-lg font-semibold", 5: "font-semibold" };

function parse(text) {
  const lines = String(text).replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (isRule(line)) { blocks.push({ t: "hr" }); i++; continue; }
    const h = line.match(/^(#{1,4})\s+(.*?)\s*#*\s*$/);
    if (h) { blocks.push({ t: "h", level: h[1].length, text: h[2] }); i++; continue; }
    if (isTableLine(line)) {
      const rows = [];
      while (i < lines.length && isTableLine(lines[i])) rows.push(lines[i++]);
      blocks.push({ t: "table", rows });
      continue;
    }
    if (isQuote(line)) {
      const rows = [];
      while (i < lines.length && isQuote(lines[i])) rows.push(lines[i++].replace(/^\s*>\s?/, ""));
      blocks.push({ t: "quote", text: rows.join("\n") });
      continue;
    }
    if (isBullet(line) || isOrdered(line)) {
      const ordered = isOrdered(line);
      const items = [];
      while (i < lines.length && lines[i].trim() && (ordered ? isOrdered(lines[i]) : isBullet(lines[i]) && !isRule(lines[i]))) {
        let item = lines[i++].replace(/^\s*(?:[-*]|\d+[.)])\s+/, "");
        // A wrapped continuation line (indented, not a new item) belongs to the same item.
        while (i < lines.length && lines[i].trim() && /^\s{2,}\S/.test(lines[i]) && !isBullet(lines[i]) && !isOrdered(lines[i])) item += " " + lines[i++].trim();
        items.push(item);
      }
      blocks.push({ t: ordered ? "ol" : "ul", items });
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !(para.length && startsBlock(lines[i]))) para.push(lines[i++]);
    blocks.push({ t: "p", text: para.join("\n") });
  }
  return blocks;
}

/**
 * `top` is the heading level that "#" and "##" render as, so the text slots under the page's own headings
 * (a full page uses 2; a section inside a policy that already has an <h2> uses 3).
 */
export default function PolicyBody({ text, top = 3 }) {
  return (
    <div className="space-y-4 leading-relaxed">
      {parse(text).map((b, i) => {
        if (b.t === "hr") return <hr key={i} className="border-line" />;
        if (b.t === "h") {
          const level = Math.min(5, Math.max(top, top + b.level - 2));
          const Tag = `h${level}`;
          return <Tag key={i} className={HEADING_CLS[level]}>{inline(b.text, `t${i}`)}</Tag>;
        }
        if (b.t === "table") return <Table key={i} lines={b.rows} />;
        if (b.t === "quote") return <blockquote key={i} className="border-l-4 border-line pl-4 text-muted">{inline(b.text, `q${i}`)}</blockquote>;
        if (b.t === "ul") return <ul key={i} className="list-disc space-y-1.5 pl-6">{b.items.map((l, j) => <li key={j}>{inline(l, `u${i}-${j}`)}</li>)}</ul>;
        if (b.t === "ol") return <ol key={i} className="list-decimal space-y-1.5 pl-6">{b.items.map((l, j) => <li key={j}>{inline(l, `o${i}-${j}`)}</li>)}</ol>;
        return <p key={i} className="whitespace-pre-line">{inline(b.text, `p${i}`)}</p>;
      })}
    </div>
  );
}
