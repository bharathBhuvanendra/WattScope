import { fetchApiDataset } from "../lib/api-data.ts";
const data = await fetchApiDataset();
if (
  data.buildings.length !== 10 ||
  data.buildings.some((b) => b.readings.length !== 24)
)
  throw new Error("Unexpected dataset");
console.log(
  JSON.stringify(
    {
      buildings: data.buildings.length,
      months: data.buildings.reduce((n, b) => n + b.readings.length, 0),
      available: data.buildings.reduce(
        (n, b) =>
          n + b.readings.filter((r) => r.electricityKwh !== null).length,
        0,
      ),
      first: data.buildings[0],
    },
    null,
    2,
  ),
);
