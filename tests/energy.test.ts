import { describe, expect, it } from "vitest";
import { annual, analyze, MonthlyReading } from "../lib/energy";
const readings = (year = 2025, value = 100): MonthlyReading[] =>
  Array.from({ length: 12 }, (_, i) => ({
    year,
    month: i + 1,
    electricityKwh: value,
  }));
describe("annual validation", () => {
  it("totals twelve unique months", () =>
    expect(annual(readings(), 2025).total).toBe(1200));
  it("allows legitimate zero readings", () =>
    expect(annual(readings(2025, 0), 2025).total).toBe(0));
  it("rejects missing months", () =>
    expect(annual(readings().slice(1), 2025).issues).toContain(
      "Jan: missing reading",
    ));
  it("rejects duplicate months", () =>
    expect(annual([...readings(), readings()[0]], 2025).total).toBeNull());
  it.each([null, -1, NaN, Infinity])("rejects invalid reading %s", (value) => {
    const data = readings();
    data[0].electricityKwh = value;
    expect(annual(data, 2025).total).toBeNull();
  });
  it("rejects invalid month numbers", () =>
    expect(
      annual(
        [...readings(), { year: 2025, month: 13, electricityKwh: 1 }],
        2025,
      ).total,
    ).toBeNull());
});
describe("year comparison", () => {
  it("calculates change", () =>
    expect(
      analyze(
        {
          id: "1",
          name: "Test",
          type: "office",
          readings: [...readings(), ...readings(2024, 80)],
        },
        2025,
      ).change,
    ).toBe(25));
  it("does not divide by a zero baseline", () => {
    const result = analyze(
      {
        id: "1",
        name: "Test",
        type: "office",
        readings: [...readings(), ...readings(2024, 0)],
      },
      2025,
    );
    expect(result.change).toBeNull();
    expect(result.increased).toBe(true);
  });
  it("requires both complete years", () =>
    expect(
      analyze(
        { id: "1", name: "Test", type: "office", readings: readings() },
        2025,
      ).change,
    ).toBeNull());
});
