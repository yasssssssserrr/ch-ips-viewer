import { CircleAlert, Eraser, FileUp } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Button, buttonVariants } from "@/components/ui/button";
import { StartPanel } from "@/components/StartPanel";
import { SummarySkeleton } from "@/components/SummarySkeleton";
import { SummaryView } from "@/components/SummaryView";
import { useViewer } from "@/state/viewer";

export function ViewerPage() {
  const { t } = useTranslation();
  const { state, clear, loadFile } = useViewer();
  const input = useRef<HTMLInputElement>(null);
  const { source } = state;
  const note = source?.kind === "example" ? t("source.demoNote") : source?.kind === "upload" ? t("source.uploadNote") : source?.kind === "smart" ? t("source.serverNote", { host: new URL(source.baseUrl).host }) : undefined;

  if (state.status === "idle") return <StartPanel />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted" data-testid="source-note">{note}</p>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => input.current?.click()}><FileUp aria-hidden="true" className="size-4" />{t("start.loadAnother")}</Button>
          <input ref={input} type="file" accept=".json,application/json,application/fhir+json" className="sr-only" aria-label={t("start.loadAnother")} data-testid="file-input"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void loadFile(f); e.target.value = ""; }} />
          <Button size="sm" onClick={clear}><Eraser aria-hidden="true" className="size-4" />{t("start.clear")}</Button>
        </div>
      </div>
      {state.status === "loading" && <SummarySkeleton />}
      {state.status === "error" && (
        <div role="alert" className="flex items-start gap-3 rounded-lg border border-line-strong bg-surface px-4 py-3" data-testid="error">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-ink" />
          <div>
            <p className="font-semibold">{t("errors.title")}</p>
            <p>{t(`errors.${state.error ?? "readFailed"}`, { message: state.errorMessage })}</p>
            {state.error === "expired" && <Link to="/connect" className={buttonVariants({ variant: "primary", size: "sm", className: "mt-2" })}>{t("nav.connect")}</Link>}
          </div>
        </div>
      )}
      {state.status === "ready" && state.summary && <SummaryView summary={state.summary} />}
    </div>
  );
}
