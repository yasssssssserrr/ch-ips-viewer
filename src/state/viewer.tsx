import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { parseBundleText } from "@/fhir/bundle";
import { markFailedTypes, summarize, type PatientSummary } from "@/fhir/summary";
import { EXAMPLES, exampleUrl } from "@/examples/manifest";
import { fetchPatientBundle, isExpired, logout as smartLogout, restoreConnection, type Connection } from "@/smart/session";

export type Source =
  | { kind: "example"; id: string }
  | { kind: "upload"; name: string }
  | { kind: "smart"; baseUrl: string; patientId: string; authorized: boolean };

export interface ViewerState {
  status: "idle" | "loading" | "ready" | "error";
  summary?: PatientSummary;
  /** The parsed Bundle as loaded; only sent anywhere when the user asks for profile validation. */
  bundle?: unknown;
  source?: Source;
  /** Key under `errors.` in the translation files. */
  error?: string;
  errorMessage?: string;
}

interface ViewerApi {
  state: ViewerState;
  connection?: Connection;
  loadText(text: string, name: string): void;
  loadFile(file: File): Promise<void>;
  loadExample(id: string): Promise<void>;
  refresh(): Promise<void>;
  clear(): void;
  logout(): void;
}

const MAX_BYTES = 10 * 1024 * 1024;
const Ctx = createContext<ViewerApi | undefined>(undefined);

export function useViewer(): ViewerApi {
  const api = useContext(Ctx);
  if (!api) throw new Error("useViewer outside ViewerProvider");
  return api;
}

export function ViewerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ViewerState>({ status: "idle" });
  const [connection, setConnection] = useState<Connection>();
  // Guards against a slow earlier request overwriting a newer one.
  const ticket = useRef(0);

  const show = useCallback((text: string, source: Source) => {
    const parsed = parseBundleText(text);
    // A new patient always replaces the previous one; nothing is merged.
    setState(parsed.ok ? { status: "ready", summary: summarize(parsed.bundle), bundle: parsed.bundle, source } : { status: "error", error: parsed.error, source });
  }, []);

  const loadText = useCallback((text: string, name: string) => { ticket.current += 1; show(text, { kind: "upload", name }); }, [show]);

  const loadFile = useCallback(async (file: File) => {
    const mine = ++ticket.current;
    if (file.size > MAX_BYTES) return setState({ status: "error", error: "tooLarge", source: { kind: "upload", name: file.name } });
    setState({ status: "loading", source: { kind: "upload", name: file.name } });
    try {
      const text = await file.text();
      if (mine === ticket.current) show(text, { kind: "upload", name: file.name });
    } catch {
      if (mine === ticket.current) setState({ status: "error", error: "readFailed", source: { kind: "upload", name: file.name } });
    }
  }, [show]);

  const loadExample = useCallback(async (id: string) => {
    const def = EXAMPLES.find((e) => e.id === id);
    if (!def) return;
    const mine = ++ticket.current;
    const source: Source = { kind: "example", id };
    setState({ status: "loading", source });
    try {
      const res = await fetch(exampleUrl(def.file));
      const text = await res.text();
      if (mine === ticket.current) show(text, source);
    } catch {
      if (mine === ticket.current) setState({ status: "error", error: "readFailed", source });
    }
  }, [show]);

  const loadSmart = useCallback(async (conn: Connection) => {
    const mine = ++ticket.current;
    const source: Source = { kind: "smart", baseUrl: conn.baseUrl, patientId: conn.patientId, authorized: conn.authorized };
    if (isExpired(conn)) return setState({ status: "error", error: "expired", source });
    setState((s) => ({ status: "loading", source, summary: s.source?.kind === "smart" ? s.summary : undefined }));
    try {
      const { bundle, failedTypes } = await fetchPatientBundle(conn);
      if (mine !== ticket.current) return;
      setState({ status: "ready", source, bundle, summary: markFailedTypes(summarize(bundle), failedTypes) });
    } catch (e) {
      if (mine !== ticket.current) return;
      setState({ status: "error", error: "fetchFailed", errorMessage: e instanceof Error ? e.message : String(e), source });
    }
  }, []);

  // Resume (or complete) a SMART session when the page opens.
  useEffect(() => {
    let cancelled = false;
    void restoreConnection().then((conn) => {
      if (cancelled || !conn) return;
      setConnection(conn);
      // drop ?code=…&state=… from the address bar once the redirect is processed
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.hash}`);
      void loadSmart(conn);
    });
    return () => { cancelled = true; };
  }, [loadSmart]);

  const refresh = useCallback(async () => { if (connection) await loadSmart(connection); }, [connection, loadSmart]);
  const clear = useCallback(() => { ticket.current += 1; setState({ status: "idle" }); }, []);
  const logout = useCallback(() => { smartLogout(); setConnection(undefined); clear(); }, [clear]);

  const api = useMemo(() => ({ state, connection, loadText, loadFile, loadExample, refresh, clear, logout }), [state, connection, loadText, loadFile, loadExample, refresh, clear, logout]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
