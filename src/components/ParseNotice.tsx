import { Info, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PatientSummary } from "@/fhir/summary";
import { formatDate } from "@/lib/format";
import { Badge } from "./ui/badge";
import { ConceptText } from "./ConceptText";

/** The "structural parse, not profile validation" label, document metadata and every note the parser produced. */
export function ParseNotice({ summary }: { summary: PatientSummary }) {
  const { t, i18n } = useTranslation();
  const c = summary.composition;
  return (
    <aside aria-label={t("parse.badge")} className="rounded-lg border border-line bg-surface px-4 py-3 text-sm sm:px-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Badge variant="outline"><Info aria-hidden="true" className="size-3" />{t("parse.badge")}</Badge>
        <p className="text-muted">{t("parse.body")}</p>
      </div>
      {c && (
        <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
          {c.title && <div className="flex gap-1.5"><dt className="text-muted">{t("parse.document")}</dt><dd>{c.title}</dd></div>}
          {c.type && (c.type.text || c.type.codings.some((k) => k.display)) && <div className="flex gap-1.5"><dt className="sr-only">{t("fields.type")}</dt><dd><ConceptText concept={c.type} /></dd></div>}
          {c.date && <div className="flex gap-1.5"><dt className="text-muted">{t("parse.date")}</dt><dd>{formatDate(c.date, i18n.language)}</dd></div>}
          {c.authors.length > 0 && <div className="flex gap-1.5"><dt className="text-muted">{t("parse.author")}</dt><dd>{c.authors.join(", ")}</dd></div>}
          {c.declaredProfiles.length > 0 && <div className="basis-full"><dt className="text-muted">{t("parse.declared")}</dt>{c.declaredProfiles.map((p) => <dd key={p} className="font-mono text-xs break-all">{p}</dd>)}</div>}
        </dl>
      )}
      {summary.issues.length > 0 && (
        <div className="mt-3 border-t border-line pt-2" data-testid="issues">
          <h3 className="font-medium">{t("issues.title")}</h3>
          <ul className="mt-1 space-y-1">
            {summary.issues.map((issue, i) => (
              <li key={i} className="flex items-start gap-2" data-level={issue.level}>
                {issue.level === "warning" ? <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted" /> : <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted" />}
                <span>{t(`issues.${issue.code}`, issue.params ?? {})}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
