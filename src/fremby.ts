import { catalogueById, catalogueByName } from "./catalogue.js";
import type { Reading } from "./types.js";

export interface FrembyOptions {
  /** API base including the version path, e.g. `https://<host>/data/v1`. */
  apiBase: string;
  /** API key or user token, sent as a Bearer token. */
  token: string;
  /** Organization id, or `name=<name>`. */
  organization: string;
  /** Catalogue names (`cumulativeOperatingHours`) or ids (`TELEMETRY_TYPE_CUMULATIVE_OPERATING_HOURS`). At least one. */
  types: string[];
  /** Fremby equipment ids; empty means every machine the token can read. */
  equipmentIds?: string[];
  /** RFC 3339. The server defaults to the last 7 days, at most 31 days per call. */
  startTime?: string;
  endTime?: string;
  /** 1 to 5000, server default 500. */
  pageSize?: number;
  fetch?: typeof fetch;
}

interface TelemetryValue {
  equipmentId: string;
  timestamp: string;
  value: number;
  type: string;
}

interface ListTelemetryResponse {
  values?: TelemetryValue[];
  nextPageToken?: string;
  hasNextPage?: boolean;
}

/**
 * Read telemetry from the Fremby public API as the same `Reading` stream a
 * fleet document gives, one page at a time. The equipment reference carries the
 * Fremby id only; join `GET /organizations/{organization}/equipment` for names.
 */
export async function* fetchFrembyTelemetry(options: FrembyOptions): AsyncGenerator<Reading> {
  const doFetch = options.fetch ?? fetch;
  const ids = options.types.map(typeId);
  let pageToken: string | undefined;
  do {
    const url = new URL(`${options.apiBase.replace(/\/$/, "")}/organizations/${encodeURIComponent(options.organization)}/telemetry`);
    for (const id of ids) url.searchParams.append("measurementTypes", id);
    for (const e of options.equipmentIds ?? []) url.searchParams.append("equipmentIds", e);
    if (options.startTime) url.searchParams.set("startTime", options.startTime);
    if (options.endTime) url.searchParams.set("endTime", options.endTime);
    if (options.pageSize) url.searchParams.set("pageSize", String(options.pageSize));
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const response = await doFetch(url, {
      headers: { Accept: "application/json", Authorization: `Bearer ${options.token}` },
    });
    if (!response.ok) {
      throw new Error(`${response.status} ${response.statusText} from ${url}`);
    }
    const page = (await response.json()) as ListTelemetryResponse;
    for (const v of page.values ?? []) {
      const def = catalogueById.get(v.type);
      yield {
        equipment: { id: v.equipmentId },
        type: def?.name ?? v.type,
        time: new Date(v.timestamp).toISOString(),
        value: v.value,
        unit: def?.unit.symbol ?? "",
      };
    }
    pageToken = page.nextPageToken || undefined;
  } while (pageToken);
}

/** Accept a catalogue name or id and return the id the API wants. */
export function typeId(nameOrId: string): string {
  const byName = catalogueByName.get(nameOrId);
  if (byName) return byName.id;
  if (catalogueById.has(nameOrId)) return nameOrId;
  throw new Error(`unknown telemetry type: ${nameOrId}`);
}
