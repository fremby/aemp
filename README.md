# aemp

A reader for ISO/TS 15143-3 telematics feeds, the standard most people call
AEMP 2.0. TypeScript, ESM, Node 20+, one runtime dependency.

```sh
pnpm add aemp
```

## The standard

ISO/TS 15143-3 defines how a telematics provider hands out machine data over
HTTP: a `Fleet` document with one `Equipment` entry per machine, each carrying
an `EquipmentHeader` (make, model, serial, PIN) and a set of dated elements such
as `CumulativeOperatingHours`, `FuelUsed`, `FuelUsedLast24`, `Distance`,
`Location` and `EngineStatus`. Pages link to each other through `Links` entries
with `rel` values `self`, `next`, `prev` and `last`. The document is XML or JSON.

Most construction equipment makers and many telematics vendors publish such a
feed. They differ in key casing, in which elements they fill, in the unit
spellings they use and in how they authenticate. This package absorbs the first
three so your code reads one shape.

## What the package does

- Decodes a fleet page from JSON or XML into a typed `Fleet`, matching keys
  without regard to case.
- Follows `Links` paging (`rel: next`) to the last page.
- Turns every dated element into a `Reading` with a stable type name taken from
  the element name (`cumulativeOperatingHours`, `fuelUsedLast24`, ...), a time, a
  value and a unit, converting the vendor's unit spelling where it is known.
- Extracts the last known `Location` of each machine as a `Position`.
- Reports what a feed contains: machines, pages, elements filled, time range,
  unknown unit spellings.

It does not correct, smooth or fill anything. A counter that drops in the feed
drops in the output.

## Library

```ts
import { fetchFleet, readingsFromFleet, positionsFromFleet, basicAuth } from "aemp";

const url = "https://vendor.example/api/aemp/v2/15143/-3/Fleet/1";

for await (const page of fetchFleet(url, { headers: basicAuth(user, password) })) {
  for (const r of readingsFromFleet(page.fleet)) {
    // { equipment: { serial, pin, make, model }, type: "cumulativeOperatingHours",
    //   time: "2026-12-01T05:58:12.000Z", value: 4321.5, unit: "h", source: "CumulativeOperatingHours" }
  }
  positionsFromFleet(page.fleet); // [{ equipment, time, latitude, longitude, altitude? }]
}
```

`decodeFleet(text)` decodes a document you already have. `bearerAuth(token)` is
the other common scheme; any other header goes in `headers` as is.

### Types and units

Type names, natures (cumulative, aggregated, instantaneous) and units are listed
in the exported `catalogue`. Values are converted to the catalogue unit (hours,
litres, kilometres, kilograms, km/h, percent) when the vendor's `*Units` field is
a spelling the library knows; US gallons and miles are converted and `ton` is read
as the metric tonne. An unknown spelling leaves the value untouched and keeps the
vendor's unit string, so nothing is rescaled by guesswork.

### Scope

Readings are produced for the elements ISO/TS 15143-3:2016 names. Anything else
a vendor sends, including 2020-edition additions and vendor extensions, stays in
the decoded `Equipment` object under its own key and is counted by `aemp check`,
so nothing is lost; it is just not named yet.

## Command line

```sh
npx aemp check <url> --basic user:password          # what the feed contains, as JSON
npx aemp fleet <url> --bearer TOKEN --positions     # readings as NDJSON
```

`--header "Name: value"` adds any other header. `AEMP_TOKEN` in the environment
is used as the bearer token when no auth flag is given.

## The same readings from a multi-vendor source

The type catalogue is the one the [Fremby](https://fremby.no) API uses, so the
`Reading` stream from one vendor's feed and the stream from an account that
aggregates many vendors have the same shape:

```ts
import { fetchFrembyTelemetry } from "aemp";

for await (const r of fetchFrembyTelemetry({
  apiBase: "https://<host>/data/v1",
  token: process.env.FREMBY_TOKEN!,
  organization: "name=Example AS",
  types: ["cumulativeOperatingHours", "fuelUsedLast24"],
  startTime: "2026-11-01T00:00:00Z",
})) {
  // r.equipment.id is the Fremby equipment id
}
```

```sh
npx aemp fremby https://<host>/data/v1 name=Example cumulativeOperatingHours --token T
```

## Licence

Apache 2.0. Maintained by [Fremby](https://fremby.no), which reads these feeds
from some forty providers. Issues and pull requests at
[github.com/fremby/aemp](https://github.com/fremby/aemp).
