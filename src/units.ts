// Unit conversion between what a vendor writes in a `*Units` field and the
// catalogue symbol. Each entry: lower-cased spelling -> [dimension, factor to the
// dimension's base]. Bases: h, L, km, kg, Wh, km/h, %, V.

type Dimension = "time" | "volume" | "distance" | "mass" | "energy" | "speed" | "ratio" | "potential";

const spellings: Record<string, [Dimension, number]> = {
  // time
  hour: ["time", 1],
  hours: ["time", 1],
  h: ["time", 1],
  minute: ["time", 1 / 60],
  minutes: ["time", 1 / 60],
  min: ["time", 1 / 60],
  // volume
  litre: ["volume", 1],
  liter: ["volume", 1],
  litres: ["volume", 1],
  liters: ["volume", 1],
  l: ["volume", 1],
  millilitre: ["volume", 0.001],
  milliliter: ["volume", 0.001],
  ml: ["volume", 0.001],
  // US liquid gallon. AEMP feeds from US vendors use it; imperial gallons are not seen.
  gallon: ["volume", 3.785411784],
  gallons: ["volume", 3.785411784],
  gal: ["volume", 3.785411784],
  // distance
  kilometre: ["distance", 1],
  kilometer: ["distance", 1],
  kilometres: ["distance", 1],
  kilometers: ["distance", 1],
  km: ["distance", 1],
  metre: ["distance", 0.001],
  meter: ["distance", 0.001],
  metres: ["distance", 0.001],
  meters: ["distance", 0.001],
  m: ["distance", 0.001],
  mile: ["distance", 1.609344],
  miles: ["distance", 1.609344],
  mi: ["distance", 1.609344],
  // mass
  kilogram: ["mass", 1],
  kilograms: ["mass", 1],
  kg: ["mass", 1],
  // "ton" is read as the metric tonne; a US short ton must be spelled out.
  ton: ["mass", 1000],
  tons: ["mass", 1000],
  tonne: ["mass", 1000],
  tonnes: ["mass", 1000],
  "metric ton": ["mass", 1000],
  t: ["mass", 1000],
  "short ton": ["mass", 907.18474],
  pound: ["mass", 0.45359237],
  pounds: ["mass", 0.45359237],
  lb: ["mass", 0.45359237],
  lbs: ["mass", 0.45359237],
  // energy
  "watt hour": ["energy", 1],
  "watt hours": ["energy", 1],
  wh: ["energy", 1],
  "kilowatt hour": ["energy", 1000],
  "kilowatt hours": ["energy", 1000],
  kwh: ["energy", 1000],
  // speed
  "kilometre per hour": ["speed", 1],
  "kilometer per hour": ["speed", 1],
  "kilometres per hour": ["speed", 1],
  "kilometers per hour": ["speed", 1],
  "km/h": ["speed", 1],
  kph: ["speed", 1],
  "mile per hour": ["speed", 1.609344],
  "miles per hour": ["speed", 1.609344],
  mph: ["speed", 1.609344],
  // ratio
  percent: ["ratio", 1],
  "%": ["ratio", 1],
  // potential
  volt: ["potential", 1],
  volts: ["potential", 1],
  v: ["potential", 1],
};

/**
 * Convert `value` from the vendor's unit spelling to the target symbol.
 * Returns the value unchanged with the source unit when either side is unknown
 * or the dimensions differ, so nothing is silently rescaled.
 */
export function convert(
  value: number,
  fromUnit: string | undefined,
  toSymbol: string,
): { value: number; unit: string } {
  if (fromUnit === undefined || fromUnit === "") {
    return { value, unit: toSymbol };
  }
  const from = spellings[fromUnit.trim().toLowerCase()];
  const to = spellings[toSymbol.toLowerCase()];
  if (from === undefined || to === undefined || from[0] !== to[0]) {
    return { value, unit: fromUnit };
  }
  return { value: (value * from[1]) / to[1], unit: toSymbol };
}
