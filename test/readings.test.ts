import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { catalogue, catalogueByName } from "../src/catalogue.js";
import { decodeFleet } from "../src/decode.js";
import { elementMappings, positionsFromFleet, readingsFromFleet } from "../src/readings.js";

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
const page1 = decodeFleet(fixture("fleet-page1.json"));

const byType = (serial: string, type: string) =>
  readingsFromFleet(page1).find((r) => r.equipment.serial === serial && r.type === type);

describe("readingsFromFleet", () => {
  it("names readings with the catalogue and keeps the vendor time", () => {
    const r = byType("EXM200A0000001", "cumulativeOperatingHours");
    expect(r).toMatchObject({
      equipment: { serial: "EXM200A0000001", pin: "EXM200A0000001", make: "Example Machines", model: "EX200", equipmentId: "fleet-001" },
      value: 4321.5,
      unit: "h",
      time: "2026-12-01T05:58:12.000Z",
      source: "CumulativeOperatingHours",
    });
  });

  it("converts US units to the catalogue units", () => {
    expect(byType("USX000000000002", "fuelUsed")).toMatchObject({ value: 378.5411784, unit: "L" });
    expect(byType("USX000000000002", "distance")?.value).toBeCloseTo(16.09344, 5);
    expect(byType("USX000000000002", "cumulativePayloadTotals")).toMatchObject({ value: 2500, unit: "kg" });
  });

  it("leaves an unknown unit alone instead of guessing", () => {
    expect(byType("USX000000000002", "maximumSpeedLast24")).toMatchObject({ value: 7, unit: "furlongs per fortnight" });
  });

  it("keeps an element outside the 2016 standard in the decoded object without a reading", () => {
    const fleet = decodeFleet(JSON.stringify({ Equipment: [{ EquipmentHeader: { SerialNumber: "S" }, CumulativeEnergyUsed: { EnergyUsed: 1, EnergyUnits: "kWh", datetime: "2026-12-01T00:00:00Z" } }] }));
    expect(fleet.Equipment![0]!["CumulativeEnergyUsed"]).toBeDefined();
    expect(readingsFromFleet(fleet)).toEqual([]);
  });

  it("emits engine status as 1 or 0", () => {
    expect(byType("EXM200A0000001", "engineStatus")).toMatchObject({ value: 1, unit: "" });
  });

  it("skips elements without a usable value or time", () => {
    const fleet = decodeFleet(JSON.stringify({ Equipment: [{ EquipmentHeader: { SerialNumber: "S" }, CumulativeOperatingHours: { Hour: 1 } }] }));
    expect(readingsFromFleet(fleet)).toEqual([]);
  });

  it("maps every element to a catalogue type that exists", () => {
    for (const m of Object.values(elementMappings)) {
      expect(catalogueByName.has(m.type), m.type).toBe(true);
    }
    expect(catalogue.length).toBeGreaterThan(60);
  });
});

describe("positionsFromFleet", () => {
  it("returns the last position with altitude when present", () => {
    expect(positionsFromFleet(page1)).toEqual([
      {
        equipment: { serial: "EXM200A0000001", pin: "EXM200A0000001", make: "Example Machines", model: "EX200", equipmentId: "fleet-001" },
        time: "2026-12-01T05:58:12.000Z",
        latitude: 59.9139,
        longitude: 10.7522,
        altitude: 12,
      },
    ]);
  });
});
