import { FileJson, FlaskConical, Server, Upload } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { EXAMPLES } from "@/examples/manifest";
import { cn } from "@/lib/utils";
import { useViewer } from "@/state/viewer";
import { Button, buttonVariants } from "./ui/button";

export function StartPanel() {
  const { t } = useTranslation();
  const { loadFile, loadExample, state } = useViewer();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const busy = state.status === "loading";

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const file = e.dataTransfer.files[0];
    if (file) void loadFile(file);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("start.title")}</h1>
        <p className="mt-1 max-w-prose text-muted">{t("start.lead")}</p>
        <div
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
          className={cn("mt-5 flex flex-col items-center gap-3 rounded-lg border-2 border-dashed px-6 py-10 text-center transition-colors", over ? "border-accent bg-accent-soft" : "border-line-strong bg-surface")}
          data-testid="dropzone"
        >
          <FileJson aria-hidden="true" className="size-8 text-muted" />
          <p className="font-medium">{busy ? t("start.reading") : t("start.drop")}</p>
          <p className="text-sm text-muted">{t("start.or")}</p>
          <Button variant="primary" onClick={() => input.current?.click()} disabled={busy}><Upload aria-hidden="true" className="size-4" />{t("start.browse")}</Button>
          <input ref={input} type="file" accept=".json,application/json,application/fhir+json" className="sr-only" aria-label={t("start.browse")} data-testid="file-input"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void loadFile(f); e.target.value = ""; }} />
        </div>
      </div>
      <div className="space-y-6">
        {(["synthetic", "edge"] as const).map((group) => (
          <section key={group} aria-labelledby={`ex-${group}`}>
            <h2 id={`ex-${group}`} className="flex items-center gap-2 text-sm font-semibold"><FlaskConical aria-hidden="true" className="size-4 text-muted" />{t(group === "synthetic" ? "start.examples" : "start.edge")}</h2>
            <p className="mb-2 text-sm text-muted">{t(group === "synthetic" ? "start.examplesLead" : "start.edgeLead")}</p>
            <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
              {EXAMPLES.filter((e) => e.group === group).map((e) => (
                <li key={e.id}>
                  <button type="button" onClick={() => void loadExample(e.id)} disabled={busy} data-testid={`example-${e.id}`}
                    className="flex w-full cursor-pointer flex-col items-start px-3 py-2.5 text-left hover:bg-quiet disabled:opacity-50">
                    <span className="font-medium">{t(`examples.${e.key}.title`)}</span>
                    <span className="text-sm text-muted">{t(`examples.${e.key}.desc`)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <section aria-labelledby="ex-smart">
          <h2 id="ex-smart" className="flex items-center gap-2 text-sm font-semibold"><Server aria-hidden="true" className="size-4 text-muted" />{t("start.connectTitle")}</h2>
          <p className="mb-2 text-sm text-muted">{t("start.connectLead")}</p>
          <Link to="/connect" className={buttonVariants({ variant: "outline" })}>{t("start.connectButton")}</Link>
        </section>
      </div>
    </div>
  );
}
