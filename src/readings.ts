import { catalogueByName } from "./catalogue.js";
import type { Dated, Equipment, EquipmentRef, Fleet, Position, Reading } from "./types.js";
import { convert } from "./units.js";

interface ElementMapping {
  /** Catalogue name the element maps to. */
  type: string;
  /** Field holding the value. */
  value: string;
  /** Field holding the vendor's unit, if the element has one. */
  units?: string;
}

/** ISO/TS 15143-3:2016 element -> catalogue type. One line per element the standard names. */
export const elementMappings: Readonly<Record<string, ElementMapping>> = {
  CumulativeOperatingHours: { type: "cumulativeOperatingHours", value: "Hour" },
  CumulativeIdleHours: { type: "cumulativeIdleHours", value: "Hour" },
  CumulativeIdleNonOperatingHours: { type: "cumulativeIdleNonOperatingHours", value: "Hour" },
  CumulativeNonProductiveIdleHours: { type: "cumulativeNonproductiveIdleHours", value: "Hour" },
  CumulativeActiveRegenerationHours: { type: "cumulativeActiveRegenerationHours", value: "Hour" },
  CumulativePowerTakeOffHours: { type: "cumulativePowerTakeOffHours", value: "Hour" },
  CumulativeLoadCount: { type: "cumulativeLoadCount", value: "Count" },
  CumulativePayloadTotals: { type: "cumulativePayloadTotals", value: "Payload", units: "PayloadUnits" },
  FuelUsed: { type: "fuelUsed", value: "FuelConsumed", units: "FuelUnits" },
  FuelUsedLast24: { type: "fuelUsedLast24", value: "FuelConsumed", units: "FuelUnits" },
  FuelRemaining: { type: "fuelRemainingPercent", value: "Percent" },
  DEFRemaining: { type: "DEFRemainingPercent", value: "Percent" },
  Distance: { type: "distance", value: "Odometer", units: "OdometerUnits" },
  AverageLoadFactorLast24: { type: "averageLoadFactorLast24Percent", value: "Percent" },
  MaximumSpeedLast24: { type: "maximumSpeedLast24", value: "Speed", units: "SpeedUnits" },
};

export function equipmentRef(equipment: Equipment): EquipmentRef {
  const h = equipment.EquipmentHeader ?? {};
  const ref: EquipmentRef = {};
  if (h.SerialNumber) ref.serial = h.SerialNumber;
  if (h.PIN) ref.pin = h.PIN;
  if (h.OEMName) ref.make = h.OEMName;
  if (h.Model) ref.model = h.Model;
  if (h.EquipmentID) ref.equipmentId = h.EquipmentID;
  return ref;
}

/** Every measured value in the fleet page as readings, in catalogue units where the vendor's unit is known. */
export function readingsFromFleet(fleet: Fleet): Reading[] {
  const out: Reading[] = [];
  for (const equipment of fleet.Equipment ?? []) {
    const ref = equipmentRef(equipment);
    for (const [element, mapping] of Object.entries(elementMappings)) {
      const node = equipment[element] as (Dated & Record<string, unknown>) | undefined;
      if (node === undefined || node === null) continue;
      const raw = node[mapping.value];
      if (typeof raw !== "number" || Number.isNaN(raw)) continue;
      const time = timeOf(node);
      if (time === undefined) continue;
      const def = catalogueByName.get(mapping.type);
      const sourceUnit = mapping.units ? (node[mapping.units] as string | undefined) : undefined;
      const { value, unit } = def ? convert(raw, sourceUnit, def.unit.symbol) : { value: raw, unit: sourceUnit ?? "" };
      out.push({ equipment: ref, type: mapping.type, time, value, unit, source: element });
    }
    const engine = equipment.EngineStatus;
    if (engine && typeof engine.Running === "boolean") {
      const time = timeOf(engine);
      if (time !== undefined) {
        out.push({ equipment: ref, type: "engineStatus", time, value: engine.Running ? 1 : 0, unit: "", source: "EngineStatus" });
      }
    }
  }
  return out;
}

/** Last known positions in the fleet page. */
export function positionsFromFleet(fleet: Fleet): Position[] {
  const out: Position[] = [];
  for (const equipment of fleet.Equipment ?? []) {
    const loc = equipment.Location;
    if (!loc || typeof loc.Latitude !== "number" || typeof loc.Longitude !== "number") continue;
    const time = timeOf(loc);
    if (time === undefined) continue;
    const position: Position = { equipment: equipmentRef(equipment), time, latitude: loc.Latitude, longitude: loc.Longitude };
    if (typeof loc.Altitude === "number") position.altitude = loc.Altitude;
    out.push(position);
  }
  return out;
}

function timeOf(node: Dated): string | undefined {
  const raw = node.datetime;
  if (typeof raw !== "string" || raw === "") return undefined;
  const t = new Date(raw);
  return Number.isNaN(t.getTime()) ? undefined : t.toISOString();
}
