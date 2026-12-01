import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { basicAuth, fetchFleet } from "../src/fetch.js";
import { fetchFrembyTelemetry } from "../src/fremby.js";

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");

function fakeFetch(routes: Record<string, string>, calls: { url: string; headers: Record<string, string> }[] = []) {
  return async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, headers: Object.fromEntries(Object.entries((init?.headers ?? {}) as Record<string, string>)) });
    const body = routes[url];
    if (body === undefined) return new Response("not found", { status: 404, statusText: "Not Found" });
    return new Response(body, { status: 200 });
  };
}

describe("fetchFleet", () => {
  it("follows rel=next until the last page and sends the headers", async () => {
    const calls: { url: string; headers: Record<string, string> }[] = [];
    const doFetch = fakeFetch(
      {
        "https://example.test/aemp/v2/15143/-3/Fleet/1": fixture("fleet-page1.json"),
        "https://example.test/aemp/v2/15143/-3/Fleet/2": fixture("fleet-page2.json"),
      },
      calls,
    );
    const pages = [];
    for await (const page of fetchFleet("https://example.test/aemp/v2/15143/-3/Fleet/1", { fetch: doFetch, headers: basicAuth("u", "p") })) {
      pages.push(page);
    }
    expect(pages.map((p) => p.url)).toEqual([
      "https://example.test/aemp/v2/15143/-3/Fleet/1",
      "https://example.test/aemp/v2/15143/-3/Fleet/2",
    ]);
    expect(pages[1]!.fleet.Equipment).toHaveLength(1);
    expect(calls[0]!.headers.Authorization).toBe("Basic dTpw");
  });

  it("throws on a non-2xx page", async () => {
    const it = fetchFleet("https://example.test/missing", { fetch: fakeFetch({}) });
    await expect(it.next()).rejects.toThrow("404 Not Found");
  });
});

describe("fetchFrembyTelemetry", () => {
  it("pages with pageToken and maps enum ids to catalogue names and units", async () => {
    const calls: { url: string; headers: Record<string, string> }[] = [];
    const base = "https://api.example.test/data/v1/organizations/org1/telemetry";
    const doFetch = fakeFetch(
      {
        [`${base}?measurementTypes=TELEMETRY_TYPE_CUMULATIVE_OPERATING_HOURS&measurementTypes=TELEMETRY_TYPE_FUEL_USED_LAST24&startTime=2026-11-24T00%3A00%3A00Z`]: JSON.stringify({
          values: [{ equipmentId: "k28f3lt", timestamp: "2026-11-25T00:00:00Z", value: 10.5, type: "TELEMETRY_TYPE_CUMULATIVE_OPERATING_HOURS" }],
          nextPageToken: "p2",
          hasNextPage: true,
        }),
        [`${base}?measurementTypes=TELEMETRY_TYPE_CUMULATIVE_OPERATING_HOURS&measurementTypes=TELEMETRY_TYPE_FUEL_USED_LAST24&startTime=2026-11-24T00%3A00%3A00Z&pageToken=p2`]: JSON.stringify({
          values: [{ equipmentId: "k28f3lt", timestamp: "2026-11-25T00:00:00Z", value: 84.2, type: "TELEMETRY_TYPE_FUEL_USED_LAST24" }],
          nextPageToken: "",
          hasNextPage: false,
        }),
      },
      calls,
    );
    const readings = [];
    for await (const r of fetchFrembyTelemetry({
      apiBase: "https://api.example.test/data/v1/",
      token: "t",
      organization: "org1",
      types: ["cumulativeOperatingHours", "TELEMETRY_TYPE_FUEL_USED_LAST24"],
      startTime: "2026-11-24T00:00:00Z",
      fetch: doFetch,
    })) {
      readings.push(r);
    }
    expect(readings).toEqual([
      { equipment: { id: "k28f3lt" }, type: "cumulativeOperatingHours", time: "2026-11-25T00:00:00.000Z", value: 10.5, unit: "h" },
      { equipment: { id: "k28f3lt" }, type: "fuelUsedLast24", time: "2026-11-25T00:00:00.000Z", value: 84.2, unit: "L" },
    ]);
    expect(calls).toHaveLength(2);
    expect(calls[0]!.headers.Authorization).toBe("Bearer t");
  });

  it("rejects an unknown type before calling the API", async () => {
    const it = fetchFrembyTelemetry({ apiBase: "https://x", token: "t", organization: "o", types: ["nope"], fetch: fakeFetch({}) });
    await expect(it.next()).rejects.toThrow("unknown telemetry type: nope");
  });
});
