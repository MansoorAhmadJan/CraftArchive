type SourcePart = string | { href: string; label: string };

export function attributionParts(value: string): SourcePart[] {
  const text = value.trim();
  const parts: SourcePart[] = [];
  let cursor = 0;

  for (const match of text.matchAll(/https?:\/\/[^\s<>"'`]+/giu)) {
    let address = match[0].replace(/[.,;!?…،؛؟۔]+$/u, "");
    for (const [opening, closing] of [["(", ")"], ["[", "]"], ["{", "}"]]) {
      while (address.endsWith(closing) && address.split(closing).length > address.split(opening).length) {
        address = address.slice(0, -1);
      }
    }
    try {
      const url = new URL(address);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) continue;
      parts.push(text.slice(cursor, match.index), { href: url.href, label: url.hostname.replace(/^www\./i, "") });
      cursor = match.index + address.length;
    } catch {
      // Keep an invalid address as plain text.
    }
  }
  parts.push(text.slice(cursor));
  return parts;
}
