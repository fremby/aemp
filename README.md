# aemp

Read ISO 15143-3 (AEMP 2.0) telematics feeds and the Fremby API into one typed
stream of readings. TypeScript, ESM, Node 20+, one runtime dependency.

```sh
npm install aemp
```

## What it does

- Decodes AEMP fleet documents, JSON or XML, from any vendor that implements the
  standard. Keys are matched without regard to case, so `CumulativeOperatingHours`,
  `cumulativeOperatingHours` and the XML element all land in the same place.
- Follows `Links` paging (`rel: next`) until the last page.
- Turns every measured value into a `Reading` named with the telemetry type
  catalogue of the [Fremby](https://fremby.no) public API, which uses the AEMP
  element names, with units converted where the vendor's unit is known.
- Reads the same `Reading` stream from the Fremby API, so code written against
  one feed works unchanged against a fleet that spans many.

It does not correct, smooth or fill the data. A counter that drops in the feed
drops in the output.

## Library

```ts
import { fetchFleet, readingsFromFleet, positionsFromFleet, basicAuth } from "aemp";

for await (const page of fetchFleet("https://vendor.example/api/aemp/v2/15143/-3/Fleet/1", {
  headers: basicAuth(user, password),
})) {
  for (const r of readingsFromFleet(page.fleet)) {
    // { equipment: { serial, make, model }, type: "cumulativeOperatingHours", time, value, unit: "h", source }
  }
  positionsFromFleet(page.fleet); // [{ equipment, time, latitude, longitude }]
}
```

Decode a document you already have with `decodeFleet(text)`. The catalogue is
exported as `catalogue`, `catalogueByName` and `catalogueById`.

Same shape from Fremby:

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

## Command line

```sh
npx aemp check  <url> --basic user:password          # what the feed contains
npx aemp fleet  <url> --bearer TOKEN --positions     # readings as NDJSON
npx aemp fremby https://<host>/data/v1 name=Example cumulativeOperatingHours --token T
```

`aemp check` prints machines, pages, which AEMP elements the vendor fills, the
oldest and newest timestamps, and any unit spelling the library did not recognize.

## Units

Values are converted to the catalogue unit (hours, litres, kilometres, kilograms,
watt hours or kilowatt hours, km/h, percent, volts) when the vendor's `*Units`
field is a spelling the library knows. US gallons and miles are converted; `ton`
is read as the metric tonne. An unknown spelling leaves the value untouched and
keeps the vendor's unit string, so nothing is rescaled by guesswork.

## Scope

Readings are produced for the elements ISO/TS 15143-3:2016 names. Anything else a
vendor sends, including 2020-edition additions and vendor extensions, stays in the
decoded `Equipment` object under its own key and shows up in `aemp check` under
`elements`, so nothing is lost; it is just not named yet.

## Licence

Apache 2.0. Maintained by [Fremby](https://fremby.no).
