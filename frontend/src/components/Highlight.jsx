import { buildRegex } from "../utils/arabic";

/** split() with a capture group puts matches at odd indexes: no lastIndex bugs. */
export default function Highlight({ text, query }) {
  const re = buildRegex(query);
  if (!re || !text) return text;
  return text.split(re).map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i} className="rounded-sm bg-gold-light/50 px-0.5 text-inherit dark:bg-gold/40">
        {part}
      </mark>
    ) : (
      part
    )
  );
}
