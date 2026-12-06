import { CircleHelp, CircleSlash, FileQuestion, Lock, TriangleAlert, CheckCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { SectionData, SectionStatus } from "@/fhir/summary";
import { cn } from "@/lib/utils";

const META: Record<Exclude<SectionStatus, "entries">, { key: string; help?: string; asserted: boolean; Icon: typeof CircleHelp }> = {
  "none-known": { key: "noneKnown", help: "noneKnown", asserted: true, Icon: CheckCheck },
  unavailable: { key: "unavailable", help: "unavailable", asserted: false, Icon: CircleHelp },
  "not-asked": { key: "notAsked", help: "notAsked", asserted: false, Icon: CircleHelp },
  withheld: { key: "withheld", help: "withheld", asserted: false, Icon: Lock },
  "other-reason": { key: "otherReason", asserted: false, Icon: CircleSlash },
  "empty-no-reason": { key: "emptyNoReason", help: "emptyNoReason", asserted: false, Icon: CircleSlash },
  unresolved: { key: "unresolved", asserted: false, Icon: TriangleAlert },
  "load-failed": { key: "loadFailed", help: "loadFailed", asserted: false, Icon: TriangleAlert },
  "not-documented": { key: "notDocumented", help: "notDocumented", asserted: false, Icon: FileQuestion },
};

/**
 * One visual language for "no entries": a solid tinted box is an explicit statement by the source,
 * a dashed outline means nothing was stated. Red is never used here.
 */
export function StatusNote({ data, compact = false }: { data: Pick<SectionData<unknown>, "status" | "emptyReason">; compact?: boolean }) {
  const { t } = useTranslation();
  if (data.status === "entries") return null;
  const m = META[data.status];
  return (
    <div className={cn("flex items-start gap-2.5 rounded-md px-3 py-2 text-sm", m.asserted ? "asserted" : "absent", compact && "py-1.5")} data-status={data.status}>
      <m.Icon aria-hidden="true" className={cn("mt-0.5 size-4 shrink-0", m.asserted ? "text-accent" : "text-muted")} />
      <div>
        <p className="font-medium">{t(`status.${m.key}`, { reason: data.emptyReason })}</p>
        {m.help && !compact && <p className="text-muted">{t(`status.help.${m.help}`)}</p>}
      </div>
    </div>
  );
}
