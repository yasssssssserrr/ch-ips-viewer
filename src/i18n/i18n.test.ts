import { describe, expect, it } from "vitest";
import de from "./de.json";
import en from "./en.json";
import fr from "./fr.json";
import it_ from "./it.json";

const keys = (o: unknown, prefix = ""): string[] =>
  typeof o === "object" && o !== null ? Object.entries(o).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k)) : [prefix];

describe("translation files", () => {
  it.each([["de", de], ["fr", fr], ["it", it_]])("%s has exactly the keys of en", (_name, file) => {
    expect(keys(file).sort()).toEqual(keys(en).sort());
  });
});
