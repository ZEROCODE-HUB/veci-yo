import { describe, expect, it } from "vitest";
import { diasQueQuedan } from "./diasQueQuedan";

describe("los días que le quedan al plan", () => {
  it("cuenta hoy y el último día", () => {
    expect(diasQueQuedan("2026-12-20", "2026-12-14")).toBe(7);
  });

  it("el último día queda uno", () => {
    expect(diasQueQuedan("2026-12-14", "2026-12-14")).toBe(1);
  });

  it("pasado el último día no quedan, y no da negativo", () => {
    expect(diasQueQuedan("2026-12-10", "2026-12-14")).toBe(0);
  });

  it("cruza meses y años", () => {
    expect(diasQueQuedan("2027-01-11", "2026-12-14")).toBe(29);
  });
});
