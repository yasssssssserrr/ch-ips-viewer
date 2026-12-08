import { FlaskConical, FileJson, Plug, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import { LANGUAGES, setLanguage, type LanguageCode } from "@/i18n";
import { hostOf } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useViewer, type Source } from "@/state/viewer";
import { Button } from "./ui/button";

function SourceIndicator({ source }: { source: Source | undefined }) {
  const { t } = useTranslation();
  if (!source) return <span className="text-sm text-muted">{t("source.none")}</span>;
  const base = "inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium";
  if (source.kind === "smart") {
    return (
      <span className={cn(base, "bg-accent text-white")} data-testid="source-indicator" data-kind="smart">
        <Plug aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="truncate">{t(source.authorized ? "source.smart" : "source.open", { host: hostOf(source.baseUrl) })}</span>
      </span>
    );
  }
  const Icon = source.kind === "example" ? FlaskConical : FileJson;
  return (
    <span className={cn(base, "absent text-ink")} data-testid="source-indicator" data-kind={source.kind}>
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="truncate">{source.kind === "example" ? t("source.example") : t("source.upload", { name: source.name })}</span>
    </span>
  );
}

export function Header() {
  const { t, i18n } = useTranslation();
  const { state, refresh } = useViewer();
  const source = state.source;
  const refreshing = state.status === "loading" && source?.kind === "smart";
  const navClass = ({ isActive }: { isActive: boolean }) => cn("rounded px-2 py-1 text-sm no-underline hover:bg-quiet", isActive ? "font-semibold text-ink" : "text-muted");
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 sm:px-6">
        <div className="flex items-center gap-2.5">
          <svg aria-hidden="true" viewBox="0 0 32 32" className="size-7 shrink-0"><rect width="32" height="32" rx="6" fill="#1f5663" /><path d="M9 10h14M9 16h14M9 22h8" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></svg>
          <div className="leading-tight">
            <p className="font-semibold">{t("app.name")}</p>
            <p className="text-xs text-muted">{t("app.short")}</p>
          </div>
        </div>
        <nav aria-label="Main" className="flex gap-1">
          <NavLink to="/" end className={navClass}>{t("nav.viewer")}</NavLink>
          <NavLink to="/referrals" className={navClass}>{t("nav.referrals")}</NavLink>
          <NavLink to="/connect" className={navClass}>{t("nav.connect")}</NavLink>
          <NavLink to="/about" className={navClass}>{t("nav.about")}</NavLink>
        </nav>
        <div className="ml-auto flex min-w-0 flex-wrap items-center gap-2">
          <SourceIndicator source={source} />
          {source?.kind === "smart" && (
            <>
              <span className="text-xs text-muted" data-testid="patient-id">{t("header.patientId")}: <span className="font-mono">{source.patientId}</span></span>
              <Button size="sm" onClick={() => void refresh()} disabled={refreshing} aria-label={t("header.refresh")}>
                <RefreshCw aria-hidden="true" className={cn("size-3.5", refreshing && "animate-spin")} />
                <span className="hidden sm:inline">{refreshing ? t("header.refreshing") : t("header.refresh")}</span>
              </Button>
            </>
          )}
          <label className="flex items-center gap-1.5 text-sm">
            <span className="sr-only">{t("header.language")}</span>
            <select
              value={i18n.language.slice(0, 2)}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="h-8 cursor-pointer rounded-md border border-line-strong bg-surface px-2 text-sm"
              data-testid="language-select"
            >
              {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </label>
        </div>
      </div>
    </header>
  );
}
