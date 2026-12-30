import { expect, it } from "vitest";
import { createMeterAggregator } from "../lib/api-data";

it("aggregates a complete month, keeps zero, and rejects gaps, duplicates and invalid hours", () => {
  const parser = createMeterAggregator();
  parser.addLine(
    "timestamp," +
      Array.from({ length: 10 }, (_, i) => `Demo_office_${i}`).join(","),
  );
  for (let hour = 0; hour < 744; hour++) {
    const timestamp = new Date(Date.UTC(2016, 0, 1, hour))
      .toISOString()
      .slice(0, 19)
      .replace("T", " ");
    const values = Array.from({ length: 10 }, (_, i) =>
      i === 1
        ? "0"
        : i === 2 && hour === 0
          ? ""
          : i === 3 && hour === 0
            ? "-1"
            : i === 4 && hour === 0
              ? "NaN"
              : "2",
    );
    parser.addLine(`${timestamp},${values.join(",")}`);
  }
  const result = parser.finish();
  expect(result[0].readings[0].electricityKwh).toBe(1488);
  expect(result[1].readings[0].electricityKwh).toBe(0);
  for (const index of [2, 3, 4])
    expect(result[index].readings[0].electricityKwh).toBeNull();
  expect(result[0].readings[1].electricityKwh).toBeNull();
  parser.addLine("2016-01-01 00:00:00," + Array(10).fill("2").join(","));
  expect(parser.finish()[0].readings[0].electricityKwh).toBeNull();
});
it("rejects a changed upstream schema", () =>
  expect(() =>
    createMeterAggregator().addLine(
      "version https://git-lfs.github.com/spec/v1",
    ),
  ).toThrow());
