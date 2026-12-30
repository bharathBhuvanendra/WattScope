import { fetchApiDataset, type ApiDataset } from "./api-data";

let cached: { dataset: ApiDataset; expires: number } | undefined;
let pending: Promise<ApiDataset> | undefined;

export async function loadHistoricalDataset() {
  if (cached && Date.now() < cached.expires) return cached.dataset;
  pending ??= fetchApiDataset()
    .then((dataset) => {
      cached = { dataset, expires: Date.now() + 86_400_000 };
      return dataset;
    })
    .finally(() => {
      pending = undefined;
    });
  return pending;
}
