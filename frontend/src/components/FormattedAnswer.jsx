import React from "react";

const TOKEN_REGEX = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[\d+(?:\s*,\s*\d+)*\])/g;

// Renders **bold**, *italic* and [n] / [n, m] citation markers within one line of the answer.
// A citation is shown as a small superscript number only, so the text reads cleanly; the document
// and page for each number are listed in the Sources section after the answer (and on hover).
function renderInline(text, citationsByRef, keyPrefix) {
  return text.split(TOKEN_REGEX).filter(Boolean).map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={key}>{part.slice(2, -2)}</strong>;
    if (/^\*[^*]+\*$/.test(part)) return <em key={key}>{part.slice(1, -1)}</em>;
    if (/^\[\d+(?:\s*,\s*\d+)*\]$/.test(part)) {
      return part.match(/\d+/g).map((n) => {
        const c = citationsByRef[n];
        const title = c?.doc_title || c?.title;
        const page = c?.page ?? c?.page_number;
        return (
          <sup key={`${key}-${n}`} className="cite-ref" title={title ? `${title}${page ? `, page ${page}` : ""}` : `Source ${n}`}>
            {n}
          </sup>
        );
      });
    }
    return part;
  });
}

const CITATION_MARKERS = /\s*\[\d+(?:\s*,\s*\d+)*\]/g;

// Renders an LLM answer as paragraphs and bullet lists ("* item" / "- item").
// By default the [n] citation markers are removed so the answer reads cleanly: the documents and
// pages are listed in the Sources section after the answer. showCitations keeps them as small
// numbers (the admin view, for checking which sentence came from which source).
export default function FormattedAnswer({ text, citations = [], showCitations = false }) {
  if (!text || typeof text !== "string") {
    return <span>{String(text || "")}</span>;
  }
  if (!showCitations) {
    text = text.replace(CITATION_MARKERS, "");
  }

  const citationsByRef = {};
  citations.forEach((c, i) => {
    citationsByRef[c?.ref ?? i + 1] = c;
  });

  const blocks = [];
  text.split(/\r?\n/).forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) return;
    const bullet = line.match(/^[*-]\s+(.*)$/);
    const last = blocks[blocks.length - 1];
    if (bullet) {
      if (last?.type === "list") last.items.push(bullet[1]);
      else blocks.push({ type: "list", items: [bullet[1]] });
    } else {
      blocks.push({ type: "p", text: line.replace(/^#+\s*/, "") });
    }
  });

  return blocks.map((b, i) =>
    b.type === "list" ? (
      <ul key={i} style={{ paddingLeft: "1.25rem", margin: "0.5rem 0" }}>
        {b.items.map((item, j) => (
          <li key={j} style={{ marginBottom: "0.35rem" }}>
            {renderInline(item, citationsByRef, `${i}-${j}`)}
          </li>
        ))}
      </ul>
    ) : (
      <p key={i} style={{ margin: "0.5rem 0" }}>
        {renderInline(b.text, citationsByRef, `${i}`)}
      </p>
    )
  );
}
