import { Building } from "./energy";
const names = [
  "Harbour Exchange",
  "Juniper House",
  "Northline Works",
  "Cedar Market",
  "Wellington Place",
  "Foundry Station",
  "Lakeside Arcade",
  "Birch Commons",
  "Eastbank Centre",
  "Slate Yard",
];
export const buildings: Building[] = names.map((name, i) => ({
  id: `building-${i + 1}`,
  name,
  type: (["office", "retail", "industrial"] as const)[i % 3],
  readings: [2024, 2025].flatMap((year) =>
    Array.from({ length: 12 }, (_, m) => ({
      year,
      month: m + 1,
      electricityKwh:
        i === 9 && year === 2024
          ? 0
          : (i === 3 && year === 2025 && m === 4) ||
              (i === 6 && year === 2024 && m === 8)
            ? null
            : Math.round(
                (18000 + i * 2700) *
                  (1 + 0.18 * Math.cos((m * Math.PI) / 6)) *
                  (year === 2025
                    ? [1.12, 0.94, 1.08, 1, 0.89, 1.16, 1.03, 0.97, 1.05, 1][i]
                    : 1),
              ),
    })),
  ),
}));
