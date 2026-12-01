// ISO 15143-3 (AEMP 2.0) fleet document, as vendors send it.
//
// Element and field names follow the standard. Vendors differ in key casing
// and in which elements they fill, so every field is optional and the decoder
// looks keys up without regard to case.

export interface Links {
  rel: string;
  href: string;
}

export interface EquipmentHeader {
  OEMName?: string;
  Model?: string;
  EquipmentID?: string;
  SerialNumber?: string;
  PIN?: string;
  OEMISONumber?: string;
  UnitInstallDateTime?: string;
}

/** A dated value. The standard puts the time in a `datetime` attribute. */
export interface Dated {
  datetime?: string;
}

export interface Hours extends Dated {
  Hour?: number;
}

export interface Count extends Dated {
  Count?: number;
}

export interface Percent extends Dated {
  Percent?: number;
}

export interface FuelUsed extends Dated {
  FuelUnits?: string;
  FuelConsumed?: number;
}

export interface FuelRemaining extends Percent {
  FuelTankCapacityUnits?: string;
  FuelTankCapacity?: number;
}

export interface DEFRemaining extends Percent {
  DEFTankCapacityUnits?: string;
  DEFTankCapacity?: number;
}

export interface Distance extends Dated {
  OdometerUnits?: string;
  Odometer?: number;
}

export interface PayloadTotals extends Dated {
  PayloadUnits?: string;
  Payload?: number;
}

export interface Speed extends Dated {
  SpeedUnits?: string;
  Speed?: number;
}

export interface EngineStatus extends Dated {
  EngineNumber?: string;
  Running?: boolean;
}

export interface Location extends Dated {
  Latitude?: number;
  Longitude?: number;
  Altitude?: number;
  AltitudeUnits?: string;
}

/** One machine. The named members are the elements of ISO/TS 15143-3:2016. */
export interface Equipment {
  EquipmentHeader?: EquipmentHeader;
  Location?: Location;
  EngineStatus?: EngineStatus;
  CumulativeOperatingHours?: Hours;
  CumulativeIdleHours?: Hours;
  CumulativeIdleNonOperatingHours?: Hours;
  CumulativeNonProductiveIdleHours?: Hours;
  CumulativeActiveRegenerationHours?: Hours;
  CumulativePowerTakeOffHours?: Hours;
  CumulativeLoadCount?: Count;
  CumulativePayloadTotals?: PayloadTotals;
  FuelUsed?: FuelUsed;
  FuelUsedLast24?: FuelUsed;
  FuelRemaining?: FuelRemaining;
  DEFRemaining?: DEFRemaining;
  Distance?: Distance;
  AverageLoadFactorLast24?: Percent;
  MaximumSpeedLast24?: Speed;
  /** Any element this library does not model is kept as decoded. */
  [other: string]: unknown;
}

export interface Fleet {
  Links?: Links[];
  Equipment?: Equipment[];
  snapshotTime?: string;
}

// The normalized side: one reading per measured value, named with the public
// Fremby telemetry type catalogue, which uses the AEMP names.

export interface EquipmentRef {
  /** Fremby equipment id, present when the source is the Fremby API. */
  id?: string;
  serial?: string;
  pin?: string;
  make?: string;
  model?: string;
  /** The vendor's own EquipmentID from the header. */
  equipmentId?: string;
}

export interface Reading {
  equipment: EquipmentRef;
  /** Catalogue name, e.g. `cumulativeOperatingHours`. */
  type: string;
  /** RFC 3339 time of the measurement. */
  time: string;
  value: number;
  /** Unit symbol after conversion to the catalogue unit, or the source unit when unknown. */
  unit: string;
  /** The AEMP element the reading came from, when decoded from a fleet document. */
  source?: string;
}

export interface Position {
  equipment: EquipmentRef;
  time: string;
  latitude: number;
  longitude: number;
  altitude?: number;
}

export type MeasurementNature =
  | "instantaneous"
  | "cumulative"
  | "delta"
  | "periodic_reset"
  | "aggregated";

export interface MeasurementUnit {
  name: string;
  symbol: string;
  category?: string;
}

export interface TelemetryTypeDefinition {
  /** Enum name in the Fremby API, e.g. `TELEMETRY_TYPE_CUMULATIVE_OPERATING_HOURS`. */
  id: string;
  /** camelCase name, e.g. `cumulativeOperatingHours`. */
  name: string;
  nature: MeasurementNature;
  unit: MeasurementUnit;
  aggregationInterval?: string;
}
