import { LogOut, Network, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { formatDateTime, hostOf } from "@/lib/format";
import { DEFAULT_CONFIG, loadConfig, saveConfig, validateConfig, type SmartConfig } from "@/smart/config";
import { discover, type Discovery } from "@/smart/discovery";
import { useViewer } from "@/state/viewer";

const launchUrl = (query = "") => new URL(`launch.html${query}`, window.location.href).toString();
const field = "mt-1 block w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-sm font-medium">{label}{children}</label>;
}

function DiscoveryResult({ d }: { d: Discovery }) {
  const { t } = useTranslation();
  const yn = (v: boolean) => t(v ? "connect.discovery.yes" : "connect.discovery.no");
  return (
    <div className="rounded-lg border border-line bg-surface px-4 py-3 text-sm" data-testid="discovery">
      <h3 className="font-semibold">{t("connect.discovery.title")}</h3>
      <ul className="mt-1 space-y-1">
        {d.failures.map((f) => <li key={f} className="text-muted">{t(`connect.discovery.${f}`)}</li>)}
        {d.capability && <li>{t("connect.discovery.fhirVersion")}: {d.capability.fhirVersion ?? "?"} · {t("connect.discovery.software")}: {d.capability.software ?? "?"} · {t("connect.discovery.resources", { count: d.capability.resourceTypes.length })} · {t("connect.discovery.oauthUris")}: {yn(d.capability.oauthUris)}</li>}
        {d.smart && <li>{t("connect.discovery.pkce")}: {yn(d.smart.pkceS256)} · {t("connect.discovery.scopes", { count: d.smart.scopesSupported.length })}{d.smart.authorizationEndpoint && <> · {t("connect.discovery.authorize")}: <span className="font-mono text-xs break-all">{d.smart.authorizationEndpoint}</span></>}</li>}
      </ul>
    </div>
  );
}

export function ConnectPage() {
  const { t, i18n } = useTranslation();
  const { connection, logout } = useViewer();
  const [config, setConfig] = useState<SmartConfig>(loadConfig);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<Discovery>();
  const [patientId, setPatientId] = useState("");
  const set = (k: keyof SmartConfig) => (e: { target: { value: string } }) => { setSaved(false); setConfig({ ...config, [k]: e.target.value }); };

  const valid = (): boolean => { const e = validateConfig(config); setErrors(e); return e.length === 0; };
  const onSave = (e: FormEvent) => { e.preventDefault(); if (valid()) { saveConfig(config); setSaved(true); } };
  const onCheck = async () => { if (!valid()) return; setChecking(true); setResult(await discover(config.baseUrl)); setChecking(false); };
  const onLaunch = () => { if (!valid()) return; saveConfig(config); window.location.assign(launchUrl()); };
  const onOpen = () => { if (!valid() || !patientId.trim()) return; saveConfig(config); window.location.assign(launchUrl(`?iss=${encodeURIComponent(config.baseUrl)}&patientId=${encodeURIComponent(patientId.trim())}`)); };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t("connect.title")}</h1>
        <p className="mt-1 text-muted">{t("connect.lead")}</p>
        <p className="mt-2 flex items-start gap-2 rounded-md absent px-3 py-2 text-sm"><ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted" />{t("connect.notEpr")}</p>
      </div>

      <section aria-label={t("connect.connected")} className="rounded-lg border border-line bg-surface px-4 py-3" data-testid="connection-status">
        {connection ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium">{t("connect.connectedTo", { host: hostOf(connection.baseUrl), patient: connection.patientId })}</p>
              <p className="text-sm text-muted">{connection.expiresAt ? t("connect.expiresAt", { time: formatDateTime(connection.expiresAt, i18n.language) }) : t("connect.expiresUnknown")}</p>
            </div>
            <Button onClick={logout}><LogOut aria-hidden="true" className="size-4" />{t("connect.logout")}</Button>
          </div>
        ) : <p className="text-muted">{t("connect.notConnected")}</p>}
      </section>

      <form onSubmit={onSave} className="space-y-4">
        <Field label={t("connect.baseUrl")}><input className={field} value={config.baseUrl} onChange={set("baseUrl")} inputMode="url" spellCheck={false} data-testid="base-url" /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("connect.clientId")}><input className={field} value={config.clientId} onChange={set("clientId")} spellCheck={false} /></Field>
          <Field label={t("connect.redirectUri")}><input className={field} value={config.redirectUri} onChange={set("redirectUri")} spellCheck={false} /></Field>
        </div>
        <Field label={t("connect.scope")}><textarea className={`${field} font-mono text-xs`} rows={3} value={config.scope} onChange={set("scope")} spellCheck={false} /></Field>
        {errors.length > 0 && <ul role="alert" className="text-sm font-medium">{errors.map((e) => <li key={e}>{t(`connect.errors.${e}`)}</li>)}</ul>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="outline">{t("connect.save")}</Button>
          <Button onClick={() => { setConfig(DEFAULT_CONFIG); setErrors([]); setSaved(false); }}>{t("connect.reset")}</Button>
          <Button onClick={() => void onCheck()} disabled={checking}><Network aria-hidden="true" className="size-4" />{checking ? t("connect.discovering") : t("connect.discover")}</Button>
          <Button variant="primary" onClick={onLaunch} data-testid="launch">{t("connect.launch")}</Button>
        </div>
        {saved && <p role="status" className="text-sm text-muted">{t("connect.saved")}</p>}
      </form>

      {result && <DiscoveryResult d={result} />}

      <section className="space-y-2 border-t border-line pt-4" aria-labelledby="open-h">
        <h2 id="open-h" className="font-semibold">{t("connect.openMode")}</h2>
        <p className="text-sm text-muted">{t("connect.openLead")}</p>
        <div className="flex flex-wrap items-end gap-2">
          <Field label={t("connect.patientId")}><input className={`${field} w-64`} value={patientId} onChange={(e) => setPatientId(e.target.value)} spellCheck={false} data-testid="open-patient-id" /></Field>
          <Button onClick={onOpen} disabled={!patientId.trim()} data-testid="open-launch">{t("connect.openLaunch")}</Button>
        </div>
        <p className="text-sm text-muted">{t("connect.ehrLead")}</p>
      </section>
    </div>
  );
}
