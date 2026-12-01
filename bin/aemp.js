#!/usr/bin/env node
import {
  basicAuth,
  bearerAuth,
  fetchFleet,
  fetchFrembyTelemetry,
  positionsFromFleet,
  readingsFromFleet,
} from "../dist/index.js";

const usage = `aemp - read ISO 15143-3 (AEMP 2.0) feeds and the Fremby API as readings

  aemp fleet  <url> [auth] [--positions]        readings from every page, as NDJSON
  aemp check  <url> [auth]                      what the feed contains, as JSON
  aemp fremby <apiBase> <organization> <type...> [--token T] [--from RFC3339] [--to RFC3339]

auth:  --basic user:password | --bearer TOKEN | --header "Name: value" (repeatable)
       AEMP_TOKEN in the environment is used as the bearer token when no auth flag is given.
`;

const args = process.argv.slice(2);
const command = args.shift();

try {
  if (command === "fleet") await fleet(parse(args));
  else if (command === "check") await check(parse(args));
  else if (command === "fremby") await fremby(parse(args));
  else {
    process.stderr.write(usage);
    process.exit(command === undefined || command === "--help" || command === "-h" ? 0 : 2);
  }
} catch (err) {
  process.stderr.write(`aemp: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
}

function parse(argv) {
  const opts = { positional: [], headers: {}, flags: new Set() };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--basic") Object.assign(opts.headers, basicAuth(...splitOnce(argv[++i], ":")));
    else if (a === "--bearer" || a === "--token") Object.assign(opts.headers, bearerAuth(argv[++i]));
    else if (a === "--header") {
      const [name, value] = splitOnce(argv[++i], ":");
      opts.headers[name.trim()] = value.trim();
    } else if (a === "--from") opts.from = argv[++i];
    else if (a === "--to") opts.to = argv[++i];
    else if (a.startsWith("--")) opts.flags.add(a.slice(2));
    else opts.positional.push(a);
  }
  if (!opts.headers.Authorization && process.env.AEMP_TOKEN) {
    Object.assign(opts.headers, bearerAuth(process.env.AEMP_TOKEN));
  }
  return opts;
}

function splitOnce(s, sep) {
  if (s === undefined) throw new Error(`missing value after flag`);
  const i = s.indexOf(sep);
  if (i < 0) throw new Error(`expected "a${sep}b", got "${s}"`);
  return [s.slice(0, i), s.slice(i + 1)];
}

async function fleet(opts) {
  const [url] = opts.positional;
  if (!url) throw new Error(usage);
  for await (const page of fetchFleet(url, { headers: opts.headers })) {
    for (const r of readingsFromFleet(page.fleet)) process.stdout.write(JSON.stringify(r) + "\n");
    if (opts.flags.has("positions")) {
      for (const p of positionsFromFleet(page.fleet)) process.stdout.write(JSON.stringify({ kind: "position", ...p }) + "\n");
    }
  }
}

async function check(opts) {
  const [url] = opts.positional;
  if (!url) throw new Error(usage);
  const summary = { url, pages: 0, machines: 0, makes: {}, elements: {}, oldest: undefined, newest: undefined, unknownUnits: {} };
  for await (const page of fetchFleet(url, { headers: opts.headers })) {
    summary.pages++;
    const equipment = page.fleet.Equipment ?? [];
    summary.machines += equipment.length;
    for (const e of equipment) {
      const make = e.EquipmentHeader?.OEMName ?? "(no OEMName)";
      summary.makes[make] = (summary.makes[make] ?? 0) + 1;
      for (const key of Object.keys(e)) {
        if (key === "EquipmentHeader") continue;
        summary.elements[key] = (summary.elements[key] ?? 0) + 1;
      }
    }
    for (const r of readingsFromFleet(page.fleet)) {
      if (summary.oldest === undefined || r.time < summary.oldest) summary.oldest = r.time;
      if (summary.newest === undefined || r.time > summary.newest) summary.newest = r.time;
      const expected = r.source && r.unit !== "" && !/^(h|L|km|kg|Wh|kWh|km\/h|%|V)$/.test(r.unit);
      if (expected) summary.unknownUnits[r.unit] = (summary.unknownUnits[r.unit] ?? 0) + 1;
    }
  }
  process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
}

async function fremby(opts) {
  const [apiBase, organization, ...types] = opts.positional;
  if (!apiBase || !organization || types.length === 0) throw new Error(usage);
  const token = (opts.headers.Authorization ?? "").replace(/^Bearer /, "");
  if (!token) throw new Error("a token is required: --token T or AEMP_TOKEN");
  for await (const r of fetchFrembyTelemetry({ apiBase, organization, types, token, startTime: opts.from, endTime: opts.to })) {
    process.stdout.write(JSON.stringify(r) + "\n");
  }
}
