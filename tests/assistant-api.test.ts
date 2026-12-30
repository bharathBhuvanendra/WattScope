import { afterEach, expect, it, vi } from "vitest";
import { POST } from "../app/api/assistant/route";

const input = {
  source: "synthetic",
  year: 2025,
  scope: "building",
  question: "How much electricity did it use?",
  buildingIds: ["building-1"],
};
const ask = (body: object) =>
  POST(
    new Request("http://localhost/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("loads scoped facts on the server and drops out-of-scope model references", async () => {
  vi.stubEnv("OPENAI_API_KEY", "test-key");
  const fetchMock = vi.fn().mockResolvedValue(
    Response.json({
      status: "completed",
      output: [
        {
          type: "message",
          content: [
            {
              type: "output_text",
              text: JSON.stringify({
                title: "Electricity usage",
                text: "241,920 kWh",
                points: [],
                caveat: "",
                buildingIds: ["building-2", "building-1", "building-1"],
              }),
            },
          ],
        },
      ],
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  const response = await ask(input);
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ buildingIds: ["building-1"] });
  const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
  const facts = JSON.parse(sent.input);
  expect(facts.buildings.map((b: { id: string }) => b.id)).toEqual([
    "building-1",
  ]);
  expect(facts.portfolio.annualKwh).toBe(241920);
  expect(sent.store).toBe(false);
});

it("rejects unknown building IDs before sending a model request", async () => {
  vi.stubEnv("OPENAI_API_KEY", "test-key");
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  expect((await ask({ ...input, buildingIds: ["unknown"] })).status).toBe(400);
  expect(fetchMock).not.toHaveBeenCalled();
});

it("returns a setup error when no key is configured", async () => {
  vi.stubEnv("OPENAI_API_KEY", "");
  expect((await ask(input)).status).toBe(503);
});
