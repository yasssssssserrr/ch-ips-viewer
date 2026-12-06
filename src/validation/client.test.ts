import { describe, expect, it, vi } from "vitest";
import { validateBundle, validatorEndpoint } from "./client";

const reply = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe("validatorEndpoint", () => {
  it("appends /api/validate and drops trailing slashes", () => {
    expect(validatorEndpoint("http://localhost:8080/")).toBe("http://localhost:8080/api/validate");
    expect(validatorEndpoint("https://v.example/base/")).toBe("https://v.example/base/api/validate");
  });
  it("rejects non-http URLs", () => {
    expect(validatorEndpoint("javascript:alert(1)")).toBeUndefined();
    expect(validatorEndpoint("not a url")).toBeUndefined();
  });
});

describe("validateBundle", () => {
  it("reads a report and keeps entry numbers", async () => {
    const fetcher = reply(200, {
      valid: false, profiles: ["http://fhir.ch/ig/ch-ips/StructureDefinition/Bundle-ch-ips"], counts: { error: 1 },
      issues: [{ severity: "error", message: "Patient.name: minimum required = 1", path: "Patient", line: 3, entry: 2 }],
    });
    const r = await validateBundle("http://localhost:8080", { resourceType: "Bundle" }, fetcher);
    expect(r).toMatchObject({ ok: true, report: { valid: false, counts: { error: 1 }, issues: [{ severity: "error", entry: 2 }] } });
  });

  it("does not turn an unknown severity into an error", async () => {
    const r = await validateBundle("http://x.test", {}, reply(200, { valid: true, issues: [{ severity: "weird", message: "m" }] }));
    expect(r).toMatchObject({ ok: true, report: { issues: [{ severity: "information" }] } });
  });

  it("reports an unreachable validator", async () => {
    const fetcher = vi.fn(async () => { throw new TypeError("Failed to fetch"); }) as unknown as typeof fetch;
    expect(await validateBundle("http://x.test", {}, fetcher)).toMatchObject({ ok: false, error: "unreachable" });
  });

  it("reports a rejected request with the server message", async () => {
    expect(await validateBundle("http://x.test", {}, reply(400, { message: "not FHIR" }))).toEqual({ ok: false, error: "rejected", detail: "not FHIR" });
  });

  it("reports a response that is not a report", async () => {
    expect(await validateBundle("http://x.test", {}, reply(200, { hello: 1 }))).toMatchObject({ ok: false, error: "badResponse" });
  });

  it("never calls fetch for an invalid URL", async () => {
    const fetcher = vi.fn() as unknown as typeof fetch;
    expect(await validateBundle("ftp://x", {}, fetcher)).toMatchObject({ ok: false, error: "invalidUrl" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
