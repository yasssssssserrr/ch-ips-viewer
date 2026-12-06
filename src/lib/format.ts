/** Formats a FHIR date / dateTime for `language`. Partial dates (YYYY, YYYY-MM) stay partial instead of being invented. */
export function formatDate(value: string | undefined, language: string): string | undefined {
  if (!value) return undefined;
  const m = value.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/);
  if (!m) return value;
  const [, y, mo, d] = m;
  const year = Number(y);
  try {
    if (!mo) return String(year);
    const month = Number(mo);
    if (month < 1 || month > 12) return value;
    if (!d) return new Intl.DateTimeFormat(language, { month: "long", year: "numeric", timeZone: "UTC" }).format(Date.UTC(year, month - 1, 1));
    return new Intl.DateTimeFormat(language, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(Date.UTC(year, month - 1, Number(d)));
  } catch {
    return value;
  }
}

export function formatDateTime(epochMs: number, language: string): string {
  return new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).format(epochMs);
}

/** A `period` stored as "start/end" by the normaliser. */
export function formatPeriod(value: string | undefined, language: string): string | undefined {
  if (!value) return undefined;
  if (!value.includes("/")) return formatDate(value, language);
  const [a, b] = value.split("/");
  const start = formatDate(a || undefined, language);
  const end = formatDate(b || undefined, language);
  return [start ?? "…", end ?? "…"].join(" – ");
}

/** `tel:` target from a free-text phone number. Returns undefined when there are no digits to dial. */
export function telHref(phone: string): string | undefined {
  const cleaned = phone.replace(/(?!^\+)[^\d]/g, "");
  return /\d{3,}/.test(cleaned) ? `tel:${cleaned}` : undefined;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
