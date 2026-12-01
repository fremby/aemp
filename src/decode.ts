import { XMLParser } from "fast-xml-parser";
import type { Equipment, Fleet, Links } from "./types.js";

/** Decode one fleet page from JSON or XML text. The format is sniffed from the first character. */
export function decodeFleet(text: string): Fleet {
  const body = text.trimStart();
  if (body.startsWith("<")) {
    return fleetFromXml(body);
  }
  return fleetFromJson(JSON.parse(body));
}

export function fleetFromJson(doc: unknown): Fleet {
  if (!isRecord(doc)) {
    throw new TypeError("fleet document is not an object");
  }
  const root = pick(doc, "Fleet") ?? doc;
  if (!isRecord(root)) {
    throw new TypeError("fleet document is not an object");
  }
  return normalizeFleet(root);
}

const xml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  removeNSPrefix: true,
  parseTagValue: true,
  parseAttributeValue: false,
  trimValues: true,
  isArray: (name) => name === "Links" || name === "Equipment",
});

export function fleetFromXml(text: string): Fleet {
  const parsed = xml.parse(text) as Record<string, unknown>;
  const root = pick(parsed, "Fleet") ?? firstRecord(parsed);
  if (!isRecord(root)) {
    throw new TypeError("no Fleet element found");
  }
  return normalizeFleet(root);
}

function normalizeFleet(root: Record<string, unknown>): Fleet {
  const fleet: Fleet = {};
  const links = asArray(pick(root, "Links"));
  if (links.length > 0) {
    fleet.Links = links.filter(isRecord).map(normalizeLink);
  }
  const equipment = asArray(pick(root, "Equipment"));
  if (equipment.length > 0) {
    fleet.Equipment = equipment.filter(isRecord).map(normalizeEquipment);
  }
  const snapshot = pick(root, "snapshotTime");
  if (typeof snapshot === "string") {
    fleet.snapshotTime = snapshot;
  }
  return fleet;
}

function normalizeLink(link: Record<string, unknown>): Links {
  return {
    rel: String(pick(link, "rel") ?? ""),
    href: String(pick(link, "href") ?? ""),
  };
}

/** Map every key of the equipment onto its canonical spelling, so callers can read `CumulativeOperatingHours` whatever the vendor sent. */
function normalizeEquipment(raw: Record<string, unknown>): Equipment {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    const canonical = canonicalElement.get(key.toLowerCase()) ?? key;
    out[canonical] = isRecord(value) ? normalizeFields(value) : value;
  }
  return out as Equipment;
}

function normalizeFields(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    const canonical = canonicalField.get(key.toLowerCase()) ?? key;
    out[canonical] = typeof value === "string" ? coerceScalar(canonical, value) : value;
  }
  return out;
}

/** XML carries every value as text; numbers and booleans come back typed where the standard says so. */
function coerceScalar(field: string, value: string): unknown {
  if (numericFields.has(field)) {
    const n = Number(value);
    return Number.isNaN(n) ? value : n;
  }
  if (field === "Running") {
    return value === "true" || value === "1";
  }
  return value;
}

// Elements named in ISO/TS 15143-3:2016. Anything else a vendor sends is kept under its own key.
const elementNames = [
  "EquipmentHeader",
  "Location",
  "EngineStatus",
  "CumulativeOperatingHours",
  "CumulativeIdleHours",
  "CumulativeIdleNonOperatingHours",
  "CumulativeNonProductiveIdleHours",
  "CumulativeActiveRegenerationHours",
  "CumulativePowerTakeOffHours",
  "CumulativeLoadCount",
  "CumulativePayloadTotals",
  "FuelUsed",
  "FuelUsedLast24",
  "FuelRemaining",
  "DEFRemaining",
  "Distance",
  "AverageLoadFactorLast24",
  "MaximumSpeedLast24",
];

const fieldNames = [
  "OEMName",
  "Model",
  "EquipmentID",
  "SerialNumber",
  "PIN",
  "OEMISONumber",
  "UnitInstallDateTime",
  "datetime",
  "Hour",
  "Count",
  "Percent",
  "FuelUnits",
  "FuelConsumed",
  "FuelTankCapacityUnits",
  "FuelTankCapacity",
  "DEFTankCapacityUnits",
  "DEFTankCapacity",
  "OdometerUnits",
  "Odometer",
  "PayloadUnits",
  "Payload",
  "SpeedUnits",
  "Speed",
  "EngineNumber",
  "Running",
  "Latitude",
  "Longitude",
  "Altitude",
  "AltitudeUnits",
];

const numericFields = new Set([
  "Hour",
  "Count",
  "Percent",
  "FuelConsumed",
  "FuelTankCapacity",
  "DEFTankCapacity",
  "Odometer",
  "Payload",
  "Speed",
  "Latitude",
  "Longitude",
  "Altitude",
]);

const canonicalElement = new Map(elementNames.map((n) => [n.toLowerCase(), n]));
const canonicalField = new Map(fieldNames.map((n) => [n.toLowerCase(), n]));

/** Case-insensitive property lookup. */
export function pick(obj: Record<string, unknown>, name: string): unknown {
  if (name in obj) {
    return obj[name];
  }
  const lower = name.toLowerCase();
  for (const key of Object.keys(obj)) {
    if (key.toLowerCase() === lower) {
      return obj[key];
    }
  }
  return undefined;
}

function firstRecord(obj: Record<string, unknown>): unknown {
  for (const value of Object.values(obj)) {
    if (isRecord(value)) {
      return value;
    }
  }
  return undefined;
}

function asArray(value: unknown): unknown[] {
  if (value === undefined || value === null) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
