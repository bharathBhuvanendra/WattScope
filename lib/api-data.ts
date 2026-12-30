import type { Building } from "./energy";

export const SOURCE_URL =
  "https://media.githubusercontent.com/media/buds-lab/building-data-genome-project-2/master/data/meters/raw/electricity.csv";
export const SOURCE_PAGE =
  "https://github.com/buds-lab/building-data-genome-project-2";
export type ApiDataset = { buildings: Building[]; fetchedAt: string };

// BDG2's numeric meter CSV has no quoted fields. Do not use this for arbitrary CSV.
export function createMeterAggregator() {
  let columns: {
    index: number;
    building: Building;
    buckets: Map<string, { hours: Set<number>; sum: number; invalid: boolean }>;
  }[] = [];
  let header = false;
  return {
    addLine(line: string) {
      if (!line.trim()) return;
      const cells = line.trimEnd().split(",");
      if (!header) {
        if (cells[0] !== "timestamp")
          throw new Error("Unexpected source format");
        const ids = cells
          .map((id, index) => ({ id, index }))
          .filter(({ id }) => /_(office|retail)_/.test(id))
          .slice(0, 10);
        if (ids.length !== 10 || new Set(ids.map((c) => c.id)).size !== 10)
          throw new Error("Source building columns unavailable");
        columns = ids.map(({ id, index }) => ({
          index,
          building: {
            id,
            name: id.replaceAll("_", " "),
            type: id.includes("_office_") ? "office" : "retail",
            readings: [],
          },
          buckets: new Map(),
        }));
        header = true;
        return;
      }
      const timestamp = cells[0];
      if (!/^201[67]-\d{2}-\d{2} \d{2}:00:00$/.test(timestamp))
        throw new Error("Unexpected source timestamp");
      const time = Date.parse(timestamp.replace(" ", "T") + "Z");
      if (
        !Number.isFinite(time) ||
        new Date(time).toISOString().slice(0, 19) !==
          timestamp.replace(" ", "T")
      )
        throw new Error("Invalid source timestamp");
      const key = timestamp.slice(0, 7);
      for (const column of columns) {
        const bucket = column.buckets.get(key) ?? {
          hours: new Set<number>(),
          sum: 0,
          invalid: false,
        };
        const raw = cells[column.index];
        const value = raw?.trim() ? Number(raw) : NaN;
        if (bucket.hours.has(time) || !Number.isFinite(value) || value < 0)
          bucket.invalid = true;
        bucket.hours.add(time);
        if (Number.isFinite(value) && value >= 0) bucket.sum += value;
        column.buckets.set(key, bucket);
      }
    },
    finish(): Building[] {
      if (!header) throw new Error("Empty source response");
      return columns.map(({ building, buckets }) => ({
        ...building,
        readings: [2016, 2017].flatMap((year) =>
          Array.from({ length: 12 }, (_, index) => {
            const month = index + 1;
            const bucket = buckets.get(
              `${year}-${String(month).padStart(2, "0")}`,
            );
            const expected =
              new Date(Date.UTC(year, month, 0)).getUTCDate() * 24;
            return {
              year,
              month,
              electricityKwh:
                bucket &&
                !bucket.invalid &&
                bucket.hours.size === expected &&
                Number.isFinite(bucket.sum)
                  ? Math.round(bucket.sum * 100) / 100
                  : null,
            };
          }),
        ),
      }));
    },
  };
}

export async function fetchApiDataset(): Promise<ApiDataset> {
  const response = await fetch(SOURCE_URL, {
    cache: "no-store",
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok || !response.body)
    throw new Error("Electricity source is unavailable");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const aggregator = createMeterAggregator();
  let pending = "",
    bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 600_000_000) throw new Error("Source exceeds download limit");
      pending += decoder.decode(value, { stream: true });
      let newline: number;
      while ((newline = pending.indexOf("\n")) !== -1) {
        aggregator.addLine(pending.slice(0, newline).replace(/\r$/, ""));
        pending = pending.slice(newline + 1);
      }
      if (pending.length > 1_000_000)
        throw new Error("Source line exceeds limit");
    }
    pending += decoder.decode();
    if (pending.trim()) aggregator.addLine(pending);
    return {
      buildings: aggregator.finish(),
      fetchedAt: new Date().toISOString(),
    };
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
