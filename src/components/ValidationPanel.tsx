import { useState } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useViewer } from "@/state/viewer";
import { loadValidatorUrl, saveValidatorUrl, validateBundle, type ValidationResult } from "@/validation/client";
import { Button } from "./ui/button";

const MAX_SHOWN = 100;
const ORDER = ["fatal", "error", "warning", "information"] as const;

/** Optional: sends the loaded Bundle to a validator the user runs, only on click, and shows its report as-is. */
export function ValidationPanel() {
  const { t } = useTranslation();
  const { state } = useViewer();
  const [url, setUrl] = useState(loadValidatorUrl);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ValidationResult>();

  const run = async () => {
    setBusy(true);
    setResult(undefined);
    saveValidatorUrl(url);
    const r = await validateBundle(url, state.bundle);
    setResult(r);
    setBusy(false);
  };

  const report = result?.ok ? result.report : undefined;
  const issues = report ? [...report.issues].sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity)) : [];
  const c = report?.counts ?? {};

  return (
    <section aria-labelledby="validation-h" className="rounded-lg border border-line bg-surface px-4 py-3 text-sm sm:px-6" data-testid="validation">
      <h2 id="validation-h" className="font-medium">{t("validation.title")}</h2>
      <p className="mt-1 text-muted">{t("validation.lead")}</p>
      <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void run(); }}>
        <label className="grow">
          <span className="block text-xs text-muted">{t("validation.url")}</span>
          <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="http://localhost:8080" className="w-full rounded-md border border-line-strong bg-surface px-2 py-1.5 font-mono text-sm" />
        </label>
        <Button type="submit" disabled={busy || !url.trim() || !state.bundle}>{busy ? t("validation.running") : t("validation.button")}</Button>
      </form>

      <div aria-live="polite">
        {result && !result.ok && <p className="mt-2" role="alert">{t(`validation.error.${result.error}`, { detail: result.detail ?? "" })}</p>}
        {report && (
          <div className="mt-3 border-t border-line pt-2" data-testid="validation-report">
            <p className="flex items-center gap-2 font-medium">
              {report.valid ? <CircleCheck aria-hidden="true" className="size-4" /> : <CircleX aria-hidden="true" className="size-4" />}
              {report.valid ? t("validation.valid") : t("validation.invalid")}
              <span className="font-normal text-muted">{t("validation.counts", { errors: (c.error ?? 0) + (c.fatal ?? 0), warnings: c.warning ?? 0, info: c.information ?? 0 })}</span>
            </p>
            {report.profiles.length > 0 && (
              <p className="mt-1 text-muted">{t("validation.profiles")}: <span className="font-mono text-xs break-all">{report.profiles.join(", ")}</span></p>
            )}
            <ul className="mt-2 space-y-1.5">
              {issues.slice(0, MAX_SHOWN).map((i, k) => (
                <li key={k} data-severity={i.severity}>
                  <span className="font-medium">{i.severity}</span>
                  {i.entry !== undefined && <span className="text-muted"> · {t("validation.entry", { n: i.entry })}</span>}
                  {i.path && <span className="font-mono text-xs text-muted"> · {i.path}</span>}
                  <div>{i.message}</div>
                </li>
              ))}
            </ul>
            {issues.length > MAX_SHOWN && <p className="mt-1 text-muted">{t("validation.more", { count: issues.length - MAX_SHOWN })}</p>}
            <p className="mt-2 text-xs text-muted">{t("validation.note")}</p>
          </div>
        )}
      </div>
    </section>
  );
}
