// GeminiCliSection — "Try it with Gemini CLI" block for the Track 3 judge page.
// Shows how to connect Gemini CLI to Velora's public MCP demo. The demo needs no
// API key; tools with real side effects are refused there and return isError.

const CODE_SETTINGS = `{
  "mcpServers": {
    "velora": {
      "httpUrl": "https://tools.somosvelora.com/api/mcp"
    }
  }
}`;

const CODE_QUICKSTART = `# Install Gemini CLI (requires Node 20+)
npm install -g @google/gemini-cli

# One-time auth — run this first and complete the Google login prompt:
gemini
# (or: export GEMINI_API_KEY=<your-key-from-aistudio.google.com>)

# Add the public Velora MCP demo (no API key needed):
gemini mcp add --scope user --transport http velora https://tools.somosvelora.com/api/mcp

# Then start interactive mode and try:
gemini
> validate this CUIT: 20-12345678-6
> list the products in my catalog`;

const s = {
  section: {
    marginTop: "3rem",
    background: "#f0f7ff",
    border: "1px solid #c2d9f5",
    borderRadius: "12px",
    padding: "1.5rem",
  } as const,
  badge: {
    display: "inline-block",
    background: "#1a73e8",
    color: "white",
    padding: "0.2rem 0.65rem",
    borderRadius: "999px",
    fontSize: "0.8125rem",
    fontWeight: 600,
    marginBottom: "0.75rem",
  } as const,
  h2: {
    fontFamily: "var(--font-fraunces, Georgia, serif)",
    fontSize: "1.5rem",
    fontWeight: 700,
    margin: "0 0 0.75rem",
    color: "#1a1a1a",
  } as const,
  p: {
    color: "#444",
    fontSize: "0.9375rem",
    margin: "0 0 1rem",
    lineHeight: 1.6,
  } as const,
  label: {
    fontWeight: 600,
    fontSize: "0.875rem",
    color: "#333",
    margin: "0 0 0.35rem",
    display: "block",
  } as const,
  pre: {
    background: "#1a1a1a",
    color: "#e8e8e8",
    borderRadius: "8px",
    padding: "1rem",
    fontSize: "0.8125rem",
    lineHeight: 1.6,
    overflowX: "auto" as const,
    marginBottom: "1rem",
    fontFamily: "ui-monospace, SFMono-Regular, monospace",
  } as const,
  link: {
    color: "#1a73e8",
    fontSize: "0.875rem",
  } as const,
  note: {
    background: "#fff8e1",
    border: "1px solid #ffe082",
    borderRadius: "6px",
    padding: "0.625rem 0.875rem",
    fontSize: "0.875rem",
    color: "#5a4000",
    marginTop: "1rem",
  } as const,
};

export function GeminiCliSection() {
  return (
    <section style={s.section}>
      <span style={s.badge}>NEW — Judge Shortcut</span>
      <h2 style={s.h2}>Try it with Gemini CLI</h2>
      <p style={s.p}>
        Velora&apos;s public MCP demo needs no account and no API key. Any MCP-compatible client
        can connect; Gemini CLI is a quick way to run a tool call against it. The demo at
        tools.somosvelora.com serves 50 tools over fictional data.
      </p>

      <span style={s.label}>Quick start:</span>
      <pre style={s.pre}>{CODE_QUICKSTART}</pre>

      <span style={s.label}>
        Or add it by hand in <code>~/.gemini/settings.json</code> (this repo&apos;s{" "}
        <code>.gemini/settings.json</code> already has it):
      </span>
      <pre style={s.pre}>{CODE_SETTINGS}</pre>

      <div style={s.note}>
        <strong>Demo scope:</strong> The demo runs over fictional data. Tools with real side
        effects (<code>register_sale</code>, <code>emit_invoice</code>, payments, WhatsApp) are
        refused and return an explanatory error.
        Use <code>--yolo</code> to auto-approve tool calls and <code>-m gemini-2.5-flash</code> if
        your default model 404s on Vertex.
        The public MCP endpoint is at{" "}
        <a
          href="https://tools.somosvelora.com/api/mcp"
          style={s.link}
          target="_blank"
          rel="noopener noreferrer"
        >
          tools.somosvelora.com/api/mcp
        </a>
        {" "}(demo source:{" "}
        <a
          href="https://github.com/crossi-dev/velora-mcp-demo"
          style={s.link}
          target="_blank"
          rel="noopener noreferrer"
        >
          crossi-dev/velora-mcp-demo
        </a>
        ; this repo&apos;s MCP server:{" "}
        <a
          href="https://github.com/crossi-dev/velora-track3/blob/main/src/lib/mcp/server.ts"
          style={s.link}
          target="_blank"
          rel="noopener noreferrer"
        >
          src/lib/mcp/server.ts
        </a>
        ).
      </div>
    </section>
  );
}
