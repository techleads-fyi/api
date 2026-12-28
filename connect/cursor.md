# Connect Cursor

The quick way: open [techleads.fyi/developers](https://techleads.fyi/developers#connect) and press **Add to Cursor**. Cursor opens and asks you to install.

By hand: add this to `~/.cursor/mcp.json`, or to `.cursor/mcp.json` in one project.

```json
{
  "mcpServers": {
    "techleads": {
      "url": "https://api.techleads.fyi/mcp"
    }
  }
}
```

Then open Cursor's MCP settings, connect TechLeads and sign in with your TechLeads.fyi account. A free account works.
