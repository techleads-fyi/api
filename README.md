# TechLeads.fyi for developers

Find companies by the technology on their website, and look up any site's tech stack. Use it in Claude, ChatGPT and Cursor, from your terminal, or in your own code.

100M+ websites, 17,500+ technologies. A free account gets 50 credits a month.

[Get started](https://techleads.fyi/developers) · [API reference](https://techleads.fyi/developers/api) · [Get a key](https://techleads.fyi/signup)

## Connect your AI app

One address works everywhere. You sign in with your TechLeads.fyi account, so there is no key to paste.

```
https://api.techleads.fyi/mcp
```

| App | How |
| --- | --- |
| Claude | [Add to Claude](https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=TechLeads&connectorUrl=https%3A%2F%2Fapi.techleads.fyi%2Fmcp) or [step by step](connect/claude.md) |
| ChatGPT | [Step by step](connect/chatgpt.md) (Business, Enterprise and Edu plans) |
| Cursor | [Step by step](connect/cursor.md) |
| VS Code | [Add to VS Code](https://vscode.dev/redirect/mcp/install?name=techleads&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fapi.techleads.fyi%2Fmcp%22%7D) or [step by step](connect/vs-code.md) |
| Claude Code | [`claude mcp add --transport http techleads https://api.techleads.fyi/mcp`](connect/claude-code.md) |
| Codex | [`codex mcp add techleads --url https://api.techleads.fyi/mcp`](connect/codex.md) |

Then ask: *"How many Shopify stores in Germany use Klaviyo? Show me five."* Counts and five-row samples are free. More in [prompts.md](prompts.md).

## Use it in your code

```bash
npm i @techleads.fyi/api
```

```ts
import { TechLeads } from '@techleads.fyi/api'

const tl = new TechLeads({ apiKey: process.env.TECHLEADS_API_KEY })

// Free: how many companies match?
const count = await tl.leadsSearch({
  mode: 'count',
  technologies: ['Shopify', 'Klaviyo'],
  country: 'DE',
})
console.log(count.data?.total)

// 1 credit per company
const page = await tl.leadsSearch({ technologies: 'Shopify', country: 'US', limit: 100 })

// 1 credit per website
const site = await tl.lookup('example.com')
console.log(site.technologies, site.technology_spend)
```

The package also has `lookupBatch` (up to 1,000 websites), `leadsDomains` (enrich your own list), `startBulkLookup`, `getBulkJob`, `getBulkResults`, `downloadBulkCsv` and `cancelBulkJob` (up to 10,000), and `account`.

The industry, region, business type, company size and "does not use" filters are in the API but not yet in the package. Call [the API](https://techleads.fyi/developers/api#search-companies) for those.

Any other language works too: [openapi.json](https://techleads.fyi/openapi.json) describes every endpoint.

## Use it in your terminal

```bash
npm i -g @techleads.fyi/api
tlf login
tlf -d example.com
tlf -i domains.txt -o stacks.csv --format csv
tlf search --tech Shopify,Klaviyo --country DE --mode count
```

To run it once without installing:

```bash
npx -p @techleads.fyi/api tlf -d example.com
```

| Command | What it does |
| --- | --- |
| `-d`, `-i` | Websites to look up: a comma-separated list, or a file with one per line |
| `-o`, `--format` | Write to a file; `text`, `table`, `csv` or `json` |
| `--names`, `--fresh` | Technology names only; scan the website now |
| `search` | Company search: `--tech`, `--country`, `--keyword`, `--tlds`, `--limit`, `--mode count`, `sample` or `results` |
| `domains` | Enrich domains; add `--refresh live` to scan now |
| `bulk` | Start a job, then `bulk-status`, `bulk-results`, `bulk-download` or `bulk-cancel` with its id |
| `-u` | Your account and credits left |

Your key is saved in `~/.config/techleads/config.json`. You can also set `TECHLEADS_API_KEY` or pass `--key`.

## Credits

One credit is one company returned or one site looked up. Counts, samples, errors and repeats within 30 days are free. [Plans](https://techleads.fyi/pricing)

## Work on the package

```bash
git clone https://github.com/techleads-fyi/api.git
cd api
npm i
npm run build
node bin/tlf.js -h
```

## Help

Open an [issue](https://github.com/techleads-fyi/api/issues), or write to contact@techleads.fyi. There is also a [33-minute video](https://www.youtube.com/watch?v=AwCPIHtWDMw) with Claude, Cursor, Codex and Clay.

[MIT licence](LICENSE)
