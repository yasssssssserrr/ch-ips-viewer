import { describe, expect, it } from "vitest";
import { formatDate, formatPeriod, telHref } from "./format";

describe("formatDate", () => {
  it("formats a full date without timezone drift", () => {
    expect(formatDate("1958-04-12", "en")).toBe("April 12, 1958");
    expect(formatDate("1958-04-12T23:30:00+02:00", "de")).toBe("12. April 1958");
  });
  it("keeps partial dates partial", () => {
    expect(formatDate("2019", "en")).toBe("2019");
    expect(formatDate("2019-11", "en")).toBe("November 2019");
  });
  it("returns unparseable input unchanged and undefined for nothing", () => {
    expect(formatDate("last spring", "en")).toBe("last spring");
    expect(formatDate(undefined, "en")).toBeUndefined();
  });
});

describe("formatPeriod", () => {
  it("shows open ends", () => {
    expect(formatPeriod("2020-01-01/", "en")).toBe("January 1, 2020 – …");
    expect(formatPeriod("2014-01-01/2023-05-01", "en")).toBe("January 1, 2014 – May 1, 2023");
  });
});

describe("telHref", () => {
  it("keeps a leading plus and digits only", () => {
    expect(telHref("+41 79 555 01 01")).toBe("tel:+41795550101");
    expect(telHref("044 555 01 00")).toBe("tel:0445550100");
  });
  it("refuses values that cannot be dialled", () => {
    expect(telHref("n/a")).toBeUndefined();
    expect(telHref("javascript:alert(1)")).toBeUndefined();
  });
});
