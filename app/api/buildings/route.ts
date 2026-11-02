import { fetchApiDataset, type ApiDataset } from "../../../lib/api-data";
export const runtime = "nodejs";
export const maxDuration = 180;
let cached: { dataset: ApiDataset; expires: number } | undefined;
let pending: Promise<ApiDataset> | undefined;
export async function GET() {
  try {
    if (cached && Date.now() < cached.expires)
      return Response.json(cached.dataset);
    // Share one upstream download across concurrent requests, cache only the small result.
    pending ??= fetchApiDataset()
      .then((dataset) => {
        cached = { dataset, expires: Date.now() + 86_400_000 };
        return dataset;
      })
      .finally(() => {
        pending = undefined;
      });
    return Response.json(await pending);
  } catch {
    return Response.json(
      {
        error:
          "Could not load the public electricity dataset. Please retry or switch to synthetic data.",
      },
      { status: 502 },
    );
  }
}
