import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decodeFleet } from "../src/decode.js";

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");

describe("decodeFleet", () => {
  it("decodes a JSON page and canonicalizes key casing", () => {
    const fleet = decodeFleet(fixture("fleet-page1.json"));
    expect(fleet.Links?.map((l) => l.rel)).toEqual(["self", "next", "last"]);
    expect(fleet.snapshotTime).toBe("2026-12-01T06:00:00Z");
    expect(fleet.Equipment).toHaveLength(2);

    const second = fleet.Equipment![1]!;
    expect(second.EquipmentHeader?.OEMName).toBe("US Example Inc");
    expect(second.CumulativeOperatingHours?.Hour).toBe(987);
    expect(second.CumulativeOperatingHours?.datetime).toBe("2026-11-30T23:00:00Z");
    expect(second.FuelUsed?.FuelUnits).toBe("gallon");
  });

  it("decodes an XML page with namespace, attributes and text values", () => {
    const fleet = decodeFleet(fixture("fleet.xml"));
    expect(fleet.snapshotTime).toBe("2026-12-01T06:00:00Z");
    expect(fleet.Links).toEqual([{ rel: "self", href: "https://example.test/aemp/v2/15143/-3/Fleet/1" }]);
    const e = fleet.Equipment![0]!;
    expect(e.EquipmentHeader?.SerialNumber).toBe("EXM200A0000001");
    expect(e.CumulativeOperatingHours).toEqual({ Hour: 4321.5, datetime: "2026-12-01T05:58:12Z" });
    expect(e.CumulativeNonProductiveIdleHours?.Hour).toBe(12.5);
    expect(e.Location?.Latitude).toBe(59.9139);
    expect(e.EngineStatus?.Running).toBe(false);
  });

  it("keeps a single Equipment element as a list", () => {
    const fleet = decodeFleet(fixture("fleet.xml"));
    expect(Array.isArray(fleet.Equipment)).toBe(true);
  });

  it("unwraps a fleet nested under a root key", () => {
    const fleet = decodeFleet(JSON.stringify({ Fleet: { Equipment: [{ EquipmentHeader: { SerialNumber: "X" } }] } }));
    expect(fleet.Equipment?.[0]?.EquipmentHeader?.SerialNumber).toBe("X");
  });
});
