import { defaultBaseUrl, defaultSiteUrl, resolveApiKey } from "./config.js"
import type {
  AccountInfo,
  BatchLookupResult,
  BulkJobResult,
  BulkResultsPage,
  BulkStartResult,
  LeadSearchParams,
  LeadSearchResult,
  LeadsDomainsParams,
  LeadsDomainsResult,
  LookupOptions,
  LookupResult,
  TechLeadsOptions,
} from "./types.js"

export class TechLeadsError extends Error {
  status: number
  body: unknown

  constructor(message: string, status: number, body?: unknown) {
    super(message)
    this.name = "TechLeadsError"
    this.status = status
    this.body = body
  }
}

function asList(v?: string | string[]): string[] | undefined {
  if (v == null) return undefined
  if (Array.isArray(v)) return v.map((s) => String(s).trim()).filter(Boolean)
  return String(v)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
}

export class TechLeads {
  readonly apiKey: string
  readonly baseUrl: string
  readonly siteUrl: string

  constructor(opts: TechLeadsOptions = {}) {
    const key = resolveApiKey(opts.apiKey)
    if (!key) {
      throw new TechLeadsError(
        "API key required. Pass apiKey, set TECHLEADS_API_KEY, or run: tlf login",
        401,
      )
    }
    this.apiKey = key
    this.baseUrl = (opts.baseUrl || defaultBaseUrl()).replace(/\/$/, "")
    this.siteUrl = (opts.siteUrl || defaultSiteUrl()).replace(/\/$/, "")
  }

  private headers(extra?: Record<string, string>): Record<string, string> {
    return {
      Authorization: `Bearer ${this.apiKey}`,
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(extra || {}),
    }
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const url = `${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`
    const res = await fetch(url, {
      ...init,
      headers: { ...this.headers(), ...(init?.headers as Record<string, string> | undefined) },
    })
    const text = await res.text()
    let data: unknown = {}
    try {
      data = text ? JSON.parse(text) : {}
    } catch {
      data = { raw: text }
    }
    if (!res.ok) {
      const err = data as { error?: { message?: string; code?: string }; message?: string; detail?: string }
      const msg =
        err?.error?.message ||
        (err?.error?.code ? String(err.error.code) : undefined) ||
        err?.message ||
        err?.detail ||
        `Request failed (${res.status})`
      throw new TechLeadsError(msg, res.status, data)
    }
    return data as T
  }

  /** Single domain/URL lookup (1 credit; free within 30 days of prior charge). */
  async lookup(url: string, opts: LookupOptions = {}): Promise<LookupResult> {
    const q = new URLSearchParams()
    q.set("url", url.trim())
    if (opts.fresh) q.set("fresh", "true")
    if (opts.scan_type) q.set("scan_type", opts.scan_type)
    return this.request<LookupResult>(`/web/lookup?${q}`, { method: "GET" })
  }

  /** Batch lookup up to 1,000 domains (1 credit each successful site). */
  async lookupBatch(domains: string[], opts: LookupOptions = {}): Promise<BatchLookupResult> {
    const list = domains.map((d) => d.trim()).filter(Boolean)
    if (!list.length) throw new TechLeadsError("Provide at least one domain", 400)
    const body: Record<string, unknown> = { domains: list, urls: list }
    if (opts.fresh) body.fresh = true
    if (opts.scan_type) body.scan_type = opts.scan_type
    return this.request<BatchLookupResult>("/web/lookup/batch", {
      method: "POST",
      body: JSON.stringify(body),
    })
  }

  /** Start async bulk lookup (up to 10,000). Poll with getBulkJob. */
  async startBulkLookup(
    domains: string[],
    opts: { idempotencyKey?: string } = {},
  ): Promise<BulkStartResult> {
    const list = domains.map((d) => d.trim()).filter(Boolean)
    if (!list.length) throw new TechLeadsError("Provide at least one domain", 400)
    const headers: Record<string, string> = {}
    if (opts.idempotencyKey) headers["Idempotency-Key"] = opts.idempotencyKey
    return this.request<BulkStartResult>("/web/lookup/bulk", {
      method: "POST",
      headers,
      body: JSON.stringify({ domains: list, urls: list }),
    })
  }

  /** Bulk job status (free). */
  async getBulkJob(jobId: string): Promise<BulkJobResult> {
    return this.request<BulkJobResult>(`/web/lookup/bulk/${encodeURIComponent(jobId)}`, {
      method: "GET",
    })
  }

  /** Bulk job result page (free). */
  async getBulkResults(
    jobId: string,
    opts: { offset?: number; limit?: number } = {},
  ): Promise<BulkResultsPage> {
    const q = new URLSearchParams()
    if (opts.offset != null) q.set("offset", String(opts.offset))
    if (opts.limit != null) q.set("limit", String(opts.limit))
    const qs = q.toString()
    return this.request<BulkResultsPage>(
      `/web/lookup/bulk/${encodeURIComponent(jobId)}/results${qs ? `?${qs}` : ""}`,
      { method: "GET" },
    )
  }

  /** Download bulk results as CSV text (free). */
  async downloadBulkCsv(jobId: string): Promise<string> {
    const url = `${this.baseUrl}/web/lookup/bulk/${encodeURIComponent(jobId)}/download`
    const res = await fetch(url, { headers: this.headers({ Accept: "text/csv" }) })
    const text = await res.text()
    if (!res.ok) {
      throw new TechLeadsError(`Bulk download failed (${res.status})`, res.status, text)
    }
    return text
  }

  /** Cancel a queued/running bulk job (free). */
  async cancelBulkJob(jobId: string): Promise<BulkJobResult> {
    return this.request<BulkJobResult>(`/web/lookup/bulk/${encodeURIComponent(jobId)}/cancel`, {
      method: "POST",
    })
  }

  /**
   * Lead search by technologies / country / keyword / tlds.
   * mode=count|sample are free; mode=results (default) is 1 credit per website returned.
   */
  async leadsSearch(params: LeadSearchParams = {}): Promise<LeadSearchResult> {
    const mode = params.mode || "results"
    const body: Record<string, unknown> = { mode }
    const technologies = asList(params.technologies)
    const tlds = asList(params.tlds)
    const exclusions = asList(params.exclusions)
    if (technologies?.length) body.technologies = technologies
    if (params.country) body.country = params.country
    if (params.country_mode) body.country_mode = params.country_mode
    if (params.keyword) body.keyword = params.keyword
    if (params.keyword_mode) body.keyword_mode = params.keyword_mode
    if (tlds?.length) body.tlds = tlds
    if (exclusions?.length) body.exclusions = exclusions
    if (params.sales_ready != null) body.sales_ready = params.sales_ready
    if (params.limit != null) body.limit = params.limit
    if (params.offset != null) body.offset = params.offset
    if (params.include_count != null) body.include_count = params.include_count

    if (mode === "count" || mode === "sample") {
      const q = new URLSearchParams()
      q.set("mode", mode)
      if (technologies?.length) q.set("technologies", technologies.join(","))
      if (params.country) q.set("country", params.country)
      if (params.country_mode) q.set("country_mode", params.country_mode)
      if (params.keyword) q.set("keyword", params.keyword)
      if (params.keyword_mode) q.set("keyword_mode", params.keyword_mode)
      if (tlds?.length) q.set("tlds", tlds.join(","))
      if (exclusions?.length) q.set("exclusions", exclusions.join(","))
      if (params.sales_ready != null) q.set("sales_ready", String(params.sales_ready))
      if (params.limit != null) q.set("limit", String(params.limit))
      if (params.offset != null) q.set("offset", String(params.offset))
      if (params.include_count != null) q.set("include_count", String(params.include_count))
      return this.request<LeadSearchResult>(`/leads/search?${q}`, { method: "GET" })
    }

    return this.request<LeadSearchResult>("/leads/search", {
      method: "POST",
      body: JSON.stringify(body),
    })
  }

  /** Enrich up to 1,000 domains from the index (or live rescan up to 25). */
  async leadsDomains(params: LeadsDomainsParams): Promise<LeadsDomainsResult> {
    const domains = params.domains.map((d) => d.trim()).filter(Boolean)
    if (!domains.length) throw new TechLeadsError("Provide at least one domain", 400)
    return this.request<LeadsDomainsResult>("/leads/domains", {
      method: "POST",
      body: JSON.stringify({
        domains,
        refresh: params.refresh || "cached",
      }),
    })
  }

  /** Account credits + identity. */
  async account(): Promise<AccountInfo> {
    const res = await this.request<{ success?: boolean; data: AccountInfo }>(
      "/account/info",
      { method: "GET" },
    )
    return res.data
  }

  /** Usage summary (same auth; no credit cost). */
  async accountUsage(): Promise<unknown> {
    const res = await this.request<{ success?: boolean; data: unknown }>(
      "/account/usage",
      { method: "GET" },
    )
    return res.data
  }
}
