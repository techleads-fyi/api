export type Technology = {
  name: string
  categories?: string[]
  tag?: string
  category?: string
  technology?: string
  confidence?: number
  version?: string | null
  [key: string]: unknown
}

export type TechnologySpend = {
  monthly_usd?: number
  annual_usd?: number
  priced_technologies?: number
  total_technologies?: number
  disclaimer?: string
}

export type LookupError = string | { code?: string; message?: string }

export type LookupResult = {
  domain?: string
  url?: string
  technologies?: Technology[]
  technology_spend?: TechnologySpend | null
  success?: boolean
  credits?: number
  /** API may return a string or `{ message }` object. */
  error?: LookupError | null
  message?: string | null
  detail?: string | null
  page_meta?: { title?: string; description?: string; lang?: string; [key: string]: unknown }
  detected_at?: string
  cached?: boolean
  meta?: {
    credits_used?: number
    credits_remaining?: number
    [key: string]: unknown
  }
  [key: string]: unknown
}

export type BatchLookupResult = {
  results?: LookupResult[]
  success?: boolean
  total?: number
  successful?: number
  failed?: number
  unpaid?: unknown[]
  duration_ms?: number
  error?: LookupError | null
  meta?: {
    credits_used?: number
    credits_remaining?: number
    free_rows?: number
    failed?: number
    unpaid?: number
    [key: string]: unknown
  }
  [key: string]: unknown
}

export type AccountInfo = {
  email?: string
  name?: string
  credits_used: number
  credits_remaining: number
  credits_limit: number
}

export type LeadSearchMode = "count" | "sample" | "results"

export type LeadSearchParams = {
  mode?: LeadSearchMode
  technologies?: string | string[]
  country?: string
  country_mode?: "strict" | "standard" | "broad"
  keyword?: string
  keyword_mode?: "all" | "any"
  tlds?: string | string[]
  exclusions?: string | string[]
  sales_ready?: boolean
  limit?: number
  offset?: number
  include_count?: boolean
}

export type LeadLocation = {
  street_address?: string | null
  city?: string | null
  region?: string | null
  postal_code?: string | null
  country?: string | null
  confidence?: "verified" | "declared" | string
  [key: string]: unknown
}

export type LeadRow = {
  domain?: string
  company_name?: string | null
  country?: string | null
  emails?: string[] | null
  phones?: string[] | null
  title?: string | null
  description?: string | null
  technologies?: string[] | Technology[] | null
  linkedin?: string | null
  twitter?: string | null
  facebook?: string | null
  instagram?: string | null
  youtube?: string | null
  github?: string | null
  tiktok?: string | null
  rank?: number | null
  location?: LeadLocation | null
  registry_ids?: Array<{ kind?: string; value?: string; country?: string; [key: string]: unknown }> | null
  technology_spend?: TechnologySpend | null
  credits?: number
  data_source?: string
  scanned_at?: string | null
  [key: string]: unknown
}

export type ApiMeta = {
  request_id?: string
  mode?: string
  credits_used?: number
  credits_remaining?: number
  free_rows?: number
  free_refetch_days?: number
  data_version?: string
  [key: string]: unknown
}

export type LeadSearchResult = {
  success?: boolean
  data?: {
    total?: number | null
    total_is_lower_bound?: boolean | null
    total_display?: string | null
    results?: LeadRow[]
    limit?: number
    offset?: number
    next_offset?: number | null
    [key: string]: unknown
  }
  meta?: ApiMeta
  error?: LookupError | null
  [key: string]: unknown
}

export type LeadsDomainsParams = {
  domains: string[]
  refresh?: "cached" | "live"
}

export type LeadsDomainsResult = {
  success?: boolean
  data?: {
    results?: LeadRow[]
    not_found?: string[]
    invalid?: string[]
    unpaid?: string[]
    failed?: unknown[]
    [key: string]: unknown
  }
  meta?: ApiMeta
  error?: LookupError | null
  [key: string]: unknown
}

export type LookupOptions = {
  fresh?: boolean
  scan_type?: "deep" | "standard"
}

export type BulkStartResult = {
  success?: boolean
  data?: {
    job_id: string
    status?: string
    queue_position?: number | null
    total?: number
    unique_sites?: number
    links?: Record<string, string>
    [key: string]: unknown
  }
  meta?: ApiMeta
  error?: LookupError | null
  [key: string]: unknown
}

export type BulkJobResult = {
  success?: boolean
  data?: {
    job_id: string
    status?: string
    processed?: number
    pending?: number
    progress?: number
    credits_used?: number
    [key: string]: unknown
  }
  meta?: ApiMeta
  error?: LookupError | null
  [key: string]: unknown
}

export type BulkResultsPage = {
  success?: boolean
  data?: {
    job?: BulkJobResult["data"]
    results?: Array<Record<string, unknown>>
    offset?: number
    limit?: number
    next_offset?: number | null
    [key: string]: unknown
  }
  meta?: ApiMeta
  error?: LookupError | null
  [key: string]: unknown
}

export type TechLeadsOptions = {
  apiKey?: string
  baseUrl?: string
  siteUrl?: string
}
