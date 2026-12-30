import { loadHistoricalDataset } from "../../../lib/historical-dataset";

export const runtime = "nodejs";
export const maxDuration = 180;

export async function GET() {
  try {
    return Response.json(await loadHistoricalDataset());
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
