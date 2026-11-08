import { spawn } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"
import { hostname, platform } from "node:os"
import { TechLeads, TechLeadsError } from "./client.js"
import {
  clearApiKey,
  configPath,
  defaultSiteUrl,
  resolveApiKey,
  saveConfig,
} from "./config.js"
import {
  HELP_TEXT,
  formatAccountText,
  formatLookup,
  lookupErrorMessage,
  rowsFromBatch,
  type OutputFormat,
} from "./format.js"
import type { LeadSearchMode, LookupOptions } from "./types.js"

/** Exit codes: 0 ok, 1 generic, 2 auth, 5 API/lookup error, 7 bad input */
export const EXIT = {
  OK: 0,
  ERROR: 1,
  AUTH: 2,
  API: 5,
  USAGE: 7,
} as const

type Flags = {
  help: boolean
  json: boolean
  names: boolean
  account: boolean
  domains: string
  input: string
  output: string
  key: string
  format: OutputFormat
  cmd: string
  tech: string
  country: string
  keyword: string
  tlds: string
  mode: string
  limit: string
  offset: string
  refresh: string
  fresh: boolean
  scanType: string
  jobId: string
  idempotencyKey: string
}

function parseArgs(argv: string[]): Flags {
  const flags: Flags = {
    help: false,
    json: false,
    names: false,
    account: false,
    domains: "",
    input: "",
    output: "",
    key: "",
    format: "text",
    cmd: "",
    tech: "",
    country: "",
    keyword: "",
    tlds: "",
    mode: "",
    limit: "",
    offset: "",
    refresh: "",
    fresh: false,
    scanType: "",
    jobId: "",
    idempotencyKey: "",
  }

  const cmds = new Set([
    "login",
    "logout",
    "whoami",
    "search",
    "domains",
    "bulk",
    "bulk-status",
    "bulk-results",
    "bulk-download",
    "bulk-cancel",
  ])

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    if (a === "-h" || a === "--help" || a === "help") flags.help = true
    else if (a === "--json") {
      flags.json = true
      flags.format = "json"
    } else if (a === "--names") flags.names = true
    else if (a === "-u" || a === "whoami") flags.account = true
    else if (a === "-d" || a === "--domains") flags.domains = argv[++i] || ""
    else if (a === "-i" || a === "--input") flags.input = argv[++i] || ""
    else if (a === "-o" || a === "--output") flags.output = argv[++i] || ""
    else if (a === "--key") flags.key = argv[++i] || ""
    else if (a === "--tech" || a === "--technologies") flags.tech = argv[++i] || ""
    else if (a === "--country") flags.country = argv[++i] || ""
    else if (a === "--keyword") flags.keyword = argv[++i] || ""
    else if (a === "--tlds") flags.tlds = argv[++i] || ""
    else if (a === "--mode") flags.mode = argv[++i] || ""
    else if (a === "--limit") flags.limit = argv[++i] || ""
    else if (a === "--offset") flags.offset = argv[++i] || ""
    else if (a === "--refresh") flags.refresh = argv[++i] || ""
    else if (a === "--fresh") flags.fresh = true
    else if (a === "--scan-type") flags.scanType = argv[++i] || ""
    else if (a === "--job" || a === "--job-id") flags.jobId = argv[++i] || ""
    else if (a === "--idempotency-key") flags.idempotencyKey = argv[++i] || ""
    else if (a === "--format") {
      const v = (argv[++i] || "").toLowerCase()
      if (v !== "text" && v !== "table" && v !== "csv" && v !== "json") {
        throw Object.assign(new Error(`Invalid --format: ${v}\n\n${HELP_TEXT}`), {
          exitCode: EXIT.USAGE,
        })
      }
      flags.format = v
      if (v === "json") flags.json = true
    } else if (cmds.has(a) && !flags.cmd) {
      flags.cmd = a
      if (a.startsWith("bulk-") && argv[i + 1] && !argv[i + 1]!.startsWith("-")) {
        flags.jobId = argv[++i] || ""
      }
    } else if (!a.startsWith("-") && !flags.cmd && !flags.domains && !flags.input) {
      flags.domains = a
    } else if (a.startsWith("-")) {
      throw Object.assign(new Error(`Unknown flag: ${a}\n\n${HELP_TEXT}`), {
        exitCode: EXIT.USAGE,
      })
    } else if (!flags.domains && flags.cmd === "domains") {
      flags.domains = a
    }
  }
  return flags
}

function collectDomains(flags: Flags): string[] {
  const out: string[] = []
  if (flags.domains) {
    out.push(
      ...flags.domains
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    )
  }
  if (flags.input) {
    const text = readFileSync(flags.input, "utf8")
    out.push(
      ...text
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter((s) => s && !s.startsWith("#")),
    )
  }
  const seen = new Set<string>()
  return out.filter((d) => {
    const k = d.toLowerCase()
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

function writeOut(text: string, output?: string) {
  if (output) {
    writeFileSync(output, text)
    process.stderr.write(`Wrote ${output}\n`)
  } else {
    process.stdout.write(text)
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

function openBrowser(url: string): boolean {
  try {
    const p = platform()
    if (p === "darwin") {
      spawn("open", [url], { detached: true, stdio: "ignore" }).unref()
      return true
    }
    if (p === "win32") {
      spawn("cmd", ["/c", "start", "", url], {
        detached: true,
        stdio: "ignore",
        windowsHide: true,
      }).unref()
      return true
    }
    spawn("xdg-open", [url], { detached: true, stdio: "ignore" }).unref()
    return true
  } catch {
    return false
  }
}

async function deviceLogin(): Promise<void> {
  const site = defaultSiteUrl()
  const res = await fetch(`${site}/api/cli/device/code`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ client: "tlf", host: hostname() }),
  })
  const data = (await res.json()) as {
    user_code?: string
    device_code?: string
    verification_uri?: string
    verification_uri_complete?: string
    interval?: number
    expires_in?: number
    error?: string
    message?: string
  }
  if (!res.ok || !data.device_code || !data.user_code) {
    throw Object.assign(
      new Error(data.message || data.error || "Failed to start login"),
      { exitCode: EXIT.ERROR },
    )
  }

  const verify =
    data.verification_uri_complete ||
    `${data.verification_uri || `${site}/cli/auth`}?session=${encodeURIComponent(data.device_code)}`

  process.stderr.write(`\nCode: ${data.user_code}\n`)
  const opened = openBrowser(verify)
  if (opened) {
    process.stderr.write(`Opened browser. If it did not open:\n  ${verify}\n`)
  } else {
    process.stderr.write(`Open: ${verify}\n`)
  }
  process.stderr.write("Enter the code in the browser, then approve.\nWaiting…\n")

  const intervalMs = Math.max(2, data.interval || 3) * 1000
  const deadline = Date.now() + (data.expires_in || 900) * 1000

  while (Date.now() < deadline) {
    await sleep(intervalMs)
    const poll = await fetch(
      `${site}/api/cli/device/token?device_code=${encodeURIComponent(data.device_code)}`,
      { headers: { Accept: "application/json" } },
    )
    const body = (await poll.json()) as {
      status?: string
      api_key?: string
      error?: string
      message?: string
      interval?: number
    }

    if (poll.status === 400 && body.error === "authorization_pending") continue
    if (poll.status === 400 && body.error === "slow_down") {
      await sleep(intervalMs)
      continue
    }
    if (poll.ok && body.api_key) {
      saveConfig({ apiKey: body.api_key, siteUrl: site })
      process.stderr.write(`Saved key → ${configPath()}\n`)
      return
    }
    if (body.error === "expired_token" || body.error === "access_denied") {
      throw Object.assign(new Error(body.message || body.error), {
        exitCode: EXIT.AUTH,
      })
    }
    if (!poll.ok && body.error !== "authorization_pending") {
      throw Object.assign(
        new Error(body.message || body.error || `Login failed (${poll.status})`),
        { exitCode: EXIT.ERROR },
      )
    }
  }
  throw Object.assign(new Error("Login timed out. Run tlf login again."), {
    exitCode: EXIT.AUTH,
  })
}

function formatPayload(
  flags: Flags,
  single: unknown | null,
  rows: import("./types.js").LookupResult[],
  batch: unknown | null,
  domains: string[],
): string {
  if (flags.format === "json" || flags.json) {
    const payload = single ?? batch ?? rows
    return JSON.stringify(payload, null, 2) + "\n"
  }
  return formatLookup(rows, flags.format, {
    namesOnly: flags.names,
    labels: domains,
  })
}

function lookupOpts(flags: Flags): LookupOptions {
  const opts: LookupOptions = {}
  if (flags.fresh) opts.fresh = true
  if (flags.scanType === "deep" || flags.scanType === "standard") opts.scan_type = flags.scanType
  return opts
}

export async function runCli(argv: string[]): Promise<number> {
  let flags: Flags
  try {
    flags = parseArgs(argv)
  } catch (e) {
    const err = e as Error & { exitCode?: number }
    process.stderr.write((err.message || String(e)) + "\n")
    return err.exitCode ?? EXIT.USAGE
  }

  if (flags.help || (!argv.length && !flags.cmd)) {
    process.stdout.write(HELP_TEXT)
    return EXIT.OK
  }

  if (flags.cmd === "logout") {
    clearApiKey()
    process.stderr.write("Logged out.\n")
    return EXIT.OK
  }

  if (flags.cmd === "login") {
    await deviceLogin()
    return EXIT.OK
  }

  if (flags.cmd === "whoami") flags.account = true

  if (!resolveApiKey(flags.key || undefined)) {
    process.stderr.write("Not logged in. Run: tlf login\nOr set TECHLEADS_API_KEY / --key\n")
    return EXIT.AUTH
  }

  const client = new TechLeads({ apiKey: flags.key || undefined })

  try {
    if (flags.account) {
      const info = await client.account()
      writeOut(
        flags.json || flags.format === "json"
          ? JSON.stringify(info, null, 2) + "\n"
          : formatAccountText(info),
        flags.output || undefined,
      )
      return EXIT.OK
    }

    if (flags.cmd === "search") {
      const mode = (flags.mode || "results") as LeadSearchMode
      if (!["count", "sample", "results"].includes(mode)) {
        process.stderr.write(`Invalid --mode ${flags.mode}\n\n${HELP_TEXT}`)
        return EXIT.USAGE
      }
      if (!flags.tech && !flags.country && !flags.keyword && !flags.tlds) {
        process.stderr.write(`search needs --tech, --country, --keyword, and/or --tlds\n\n${HELP_TEXT}`)
        return EXIT.USAGE
      }
      const result = await client.leadsSearch({
        mode,
        technologies: flags.tech || undefined,
        country: flags.country || undefined,
        keyword: flags.keyword || undefined,
        tlds: flags.tlds || undefined,
        limit: flags.limit ? Number(flags.limit) : undefined,
        offset: flags.offset ? Number(flags.offset) : undefined,
      })
      writeOut(JSON.stringify(result, null, 2) + "\n", flags.output || undefined)
      return EXIT.OK
    }

    if (flags.cmd === "domains") {
      const domains = collectDomains(flags)
      if (!domains.length) {
        process.stderr.write(`No domains given.\n\n${HELP_TEXT}`)
        return EXIT.USAGE
      }
      const refresh = flags.refresh === "live" ? "live" : "cached"
      const result = await client.leadsDomains({ domains, refresh })
      writeOut(JSON.stringify(result, null, 2) + "\n", flags.output || undefined)
      return EXIT.OK
    }

    if (flags.cmd === "bulk") {
      const domains = collectDomains(flags)
      if (!domains.length) {
        process.stderr.write(`No domains given.\n\n${HELP_TEXT}`)
        return EXIT.USAGE
      }
      const result = await client.startBulkLookup(domains, {
        idempotencyKey: flags.idempotencyKey || undefined,
      })
      writeOut(JSON.stringify(result, null, 2) + "\n", flags.output || undefined)
      return EXIT.OK
    }

    if (flags.cmd === "bulk-status") {
      if (!flags.jobId) {
        process.stderr.write(`bulk-status needs a job id\n\n${HELP_TEXT}`)
        return EXIT.USAGE
      }
      const result = await client.getBulkJob(flags.jobId)
      writeOut(JSON.stringify(result, null, 2) + "\n", flags.output || undefined)
      return EXIT.OK
    }

    if (flags.cmd === "bulk-results") {
      if (!flags.jobId) {
        process.stderr.write(`bulk-results needs a job id\n\n${HELP_TEXT}`)
        return EXIT.USAGE
      }
      const result = await client.getBulkResults(flags.jobId, {
        offset: flags.offset ? Number(flags.offset) : undefined,
        limit: flags.limit ? Number(flags.limit) : undefined,
      })
      writeOut(JSON.stringify(result, null, 2) + "\n", flags.output || undefined)
      return EXIT.OK
    }

    if (flags.cmd === "bulk-download") {
      if (!flags.jobId) {
        process.stderr.write(`bulk-download needs a job id\n\n${HELP_TEXT}`)
        return EXIT.USAGE
      }
      const csv = await client.downloadBulkCsv(flags.jobId)
      writeOut(csv.endsWith("\n") ? csv : csv + "\n", flags.output || undefined)
      return EXIT.OK
    }

    if (flags.cmd === "bulk-cancel") {
      if (!flags.jobId) {
        process.stderr.write(`bulk-cancel needs a job id\n\n${HELP_TEXT}`)
        return EXIT.USAGE
      }
      const result = await client.cancelBulkJob(flags.jobId)
      writeOut(JSON.stringify(result, null, 2) + "\n", flags.output || undefined)
      return EXIT.OK
    }

    const domains = collectDomains(flags)
    if (!domains.length) {
      process.stderr.write(`No domains given.\n\n${HELP_TEXT}`)
      return EXIT.USAGE
    }

    const opts = lookupOpts(flags)
    if (domains.length === 1) {
      const result = await client.lookup(domains[0]!, opts)
      writeOut(
        formatPayload(flags, result, [result], null, domains),
        flags.output || undefined,
      )
      return lookupErrorMessage(result) ? EXIT.API : EXIT.OK
    }

    const batch = await client.lookupBatch(domains, opts)
    const rows = rowsFromBatch(batch, domains)
    writeOut(
      formatPayload(flags, null, rows, batch, domains),
      flags.output || undefined,
    )
    const anyErr =
      lookupErrorMessage(batch as import("./types.js").LookupResult) ||
      rows.some((r) => lookupErrorMessage(r))
    return anyErr ? EXIT.API : EXIT.OK
  } catch (e) {
    if (e instanceof TechLeadsError) {
      process.stderr.write(`${e.message}\n`)
      return e.status === 401 || e.status === 403 ? EXIT.AUTH : EXIT.API
    }
    throw e
  }
}

export { TechLeadsError }
