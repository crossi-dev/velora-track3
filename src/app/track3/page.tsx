// Always-English judge landing page for the Google for Startups
// AI Agents Challenge — Track 3. Bypass i18n; this URL is for evaluators
// who may or may not speak Spanish.
//
// Linked from docs/SUBMISSION_DESCRIPTION.md and from the email sent to the program
// organizer. Designed as a 60-second tour: what Velora is, what's in
// scope for Track 3, how to verify the architecture, and where to go
// next (live demo, source code, docs).
//
// New sections (contest improvements round 5+):
//   GeminiCliSection — try Velora MCP with Gemini CLI
//   BusinessMetricsSection — TAM/SAM/SOM + ROI table + Marketplace stats
//   JudgeQuerySection — live Agent Engine query button (no auth)

import Link from "next/link";
import { GeminiCliSection } from "./_components/GeminiCliSection";
import { BusinessMetricsSection } from "./_components/BusinessMetricsSection";
import { JudgeQuerySection } from "./_components/JudgeQuerySection";

export const metadata = {
  title: "Velora · Track 3 Submission · Google for Startups AI Agents Challenge",
  description:
    "Velora's submission to Track 3 — a multi-agent orchestration system built on Google ADK, Vertex AI, A2A protocol, Vertex AI Search grounding, pgvector RAG, and Vertex Agent Engine. Production live on Cloud Run.",
};

const REPO = "https://github.com/crossi-dev/velora-track3";

// NOTE: when bumping Gemini models in src/lib/gemini-models.ts, update the
// `detail` strings below so the public Track 3 page stays in sync.
// The provider wording (detail strings and lede) describes the deployed system
// and mirrors somosvelora.com/track3. The Supervisor's Claude Haiku path lives
// in the deployed (private) repo; this snapshot's code is Gemini-only.
const MANDATORY_TECH = [
  {
    label: "Vertex AI Gemini",
    detail: "Gemini 2.5 Pro (the 8 A2A specialist sub-agents; the Supervisor's ADK fallback) · Gemini 2.5 Flash (Customer Agent; Onboarding; Companion — shelved) · Flash-Lite (classifier). Not all inference is Gemini: the Supervisor answers with Claude Haiku 5.5 (Anthropic API) first, as plain text without tools, and falls back to Gemini on error or past a daily call cap. Cloud Run env is the source of truth.",
    proof: `${REPO}/blob/main/src/lib/adk/gemini-config.ts`,
  },
  {
    label: "Google ADK",
    detail: "Supervisor, Customer Agent, and Companion (shelved) wrapped as ADK Agent instances. TypeScript on Cloud Run, Python ADK on Vertex Agent Engine.",
    proof: `${REPO}/tree/main/src/lib/adk`,
  },
  {
    label: "Cloud Run",
    detail: "Production deployment in southamerica-east1. Scale-to-zero by default (--min-instances=0). Run scripts/demo-mode.mjs to warm a min-instance for the judging window.",
    proof: `${REPO}/blob/main/cloudbuild-dockerfile.yaml`,
  },
  {
    label: "Vertex AI Agent Engine",
    detail: "ReasoningEngine deployed at projects/velora-490800/locations/us-central1/reasoningEngines/2019941948445425664 (displayName: velora-supervisor-mcp). Connects to Velora's live MCP server via ADK MCPToolset + StreamableHTTPConnectionParams; verified to call query_catalog and return real catalog data. USE_AGENT_ENGINE gates routing live chat traffic through it (currently off to preserve interactive latency).",
    proof: `${REPO}/tree/main/agent-engine`,
  },
  {
    label: "A2A protocol v0.3.0",
    detail: "Agent card discoverable at /.well-known/agent-card.json. Pub/Sub transport for async events.",
    proof: "https://somosvelora.com/.well-known/agent-card.json",
  },
  {
    label: "Vertex AI Search grounding",
    detail: "LIVE in production (USE_VERTEX_SEARCH=true). Per-tenant Discovery Engine datastores provisioned and indexed. Semantic queries verified: \"bolso para la espalda\" → Mochila, \"para tomar mate\" → Mate. Resolves Argentine regional synonyms (destornillador ↔ desarmador) the SQL fuzzy matcher misses.",
    proof: `${REPO}/blob/main/src/lib/vertex-search.ts`,
  },
  {
    label: "pgvector RAG",
    detail: "Vertex text-embedding-004 (768-dim) on Supabase Postgres for semantic recall. Tenant-isolated. Implemented and wired; feature-flagged (`USE_EMBEDDINGS`); disabled in the current production deployment, enable via the flag.",
    proof: `${REPO}/blob/main/src/lib/semantic-recall.ts`,
  },
  {
    label: "Multi-agent collaboration",
    detail: "Sale → Pub/Sub LOW_STOCK event → Supervisor decision → Web push to owner. Single-agent cannot deliver this without 4-5s latency on every customer and owner turn.",
    proof: `${REPO}/blob/main/docs/SUBMISSION_DESCRIPTION.md#multi-agent-system`,
  },
];

const QUICK_LINKS = [
  {
    label: "Live demo",
    href: "https://somosvelora.com",
    note: "The owner-facing application. Spanish-first by design (Argentine SMB target market). Customer-facing channel is WhatsApp.",
  },
  {
    label: "Public agent card",
    href: "https://somosvelora.com/.well-known/agent-card.json",
    note: "A2A protocol v0.3.0 declaration with skills, contracts, and security schemes.",
  },
  {
    label: "Source code (GitHub)",
    href: REPO,
    note: "Public repo. See docs/CONTEST_PERIOD_WORK.md for the file/commit delineation of submission scope.",
  },
  {
    label: "Submission writeup",
    href: `${REPO}/blob/main/docs/SUBMISSION_DESCRIPTION.md`,
    note: "Pitch + Mandatory Technologies + Innovation highlights + Why multi-agent over single-agent.",
  },
  {
    label: "Architecture diagram",
    href: `${REPO}/blob/main/docs/ARCHITECTURE.md`,
    note: "Mermaid diagram of the full multi-agent system + A2A bus.",
  },
  {
    label: "Mandatory tech audit",
    href: `${REPO}/blob/main/docs/SUBMISSION_DESCRIPTION.md#track-3-mandate-compliance`,
    note: "Per-requirement evidence with file paths + line numbers.",
  },
  {
    label: "Submission scope (delineation)",
    href: `${REPO}/blob/main/docs/CONTEST_PERIOD_WORK.md`,
    note: "Files and commits authored during the Contest Period vs pre-existing Velora SaaS.",
  },
];

const styles = {
  page: {
    minHeight: "100dvh",
    fontFamily: "var(--font-dm-sans, system-ui, sans-serif)",
    background: "#faf9f6",
    color: "#1a1a1a",
    padding: "3rem 1.5rem",
    lineHeight: 1.6,
  } as const,
  wrap: {
    maxWidth: "920px",
    margin: "0 auto",
  } as const,
  hero: {
    marginBottom: "3rem",
  } as const,
  badge: {
    display: "inline-block",
    background: "#1a73e8",
    color: "white",
    padding: "0.25rem 0.75rem",
    borderRadius: "999px",
    fontSize: "0.875rem",
    fontWeight: 600,
    marginBottom: "1rem",
  } as const,
  h1: {
    fontFamily: "var(--font-fraunces, Georgia, serif)",
    fontSize: "clamp(2rem, 5vw, 3rem)",
    fontWeight: 700,
    margin: "0 0 1rem",
    lineHeight: 1.1,
  } as const,
  lede: {
    fontSize: "1.125rem",
    color: "#444",
    margin: "0 0 1.5rem",
    maxWidth: "70ch",
  } as const,
  cta: {
    display: "inline-block",
    background: "#1a1a1a",
    color: "white",
    padding: "0.875rem 1.5rem",
    borderRadius: "8px",
    fontSize: "1rem",
    fontWeight: 600,
    textDecoration: "none",
    marginRight: "0.75rem",
  } as const,
  ctaSecondary: {
    display: "inline-block",
    background: "transparent",
    color: "#1a1a1a",
    border: "1px solid #d0d0d0",
    padding: "0.875rem 1.5rem",
    borderRadius: "8px",
    fontSize: "1rem",
    fontWeight: 600,
    textDecoration: "none",
  } as const,
  section: {
    marginTop: "3rem",
  } as const,
  h2: {
    fontFamily: "var(--font-fraunces, Georgia, serif)",
    fontSize: "1.75rem",
    fontWeight: 700,
    margin: "0 0 1rem",
  } as const,
  card: {
    background: "white",
    border: "1px solid #ebe9e1",
    borderRadius: "12px",
    padding: "1rem 1.25rem",
    marginBottom: "0.75rem",
  } as const,
  cardLabel: {
    fontWeight: 600,
    fontSize: "1rem",
    margin: "0 0 0.25rem",
  } as const,
  cardDetail: {
    color: "#555",
    margin: "0 0 0.5rem",
    fontSize: "0.9375rem",
  } as const,
  link: {
    color: "#1a73e8",
    fontSize: "0.875rem",
    textDecoration: "none",
    fontFamily: "ui-monospace, SFMono-Regular, monospace",
  } as const,
  linkRow: {
    display: "block",
    background: "white",
    border: "1px solid #ebe9e1",
    borderRadius: "8px",
    padding: "0.875rem 1rem",
    marginBottom: "0.5rem",
    textDecoration: "none",
    color: "#1a1a1a",
  } as const,
  linkLabel: {
    fontWeight: 600,
    fontSize: "1rem",
  } as const,
  linkNote: {
    color: "#666",
    fontSize: "0.875rem",
    margin: "0.125rem 0 0",
  } as const,
  footer: {
    marginTop: "4rem",
    paddingTop: "2rem",
    borderTop: "1px solid #ebe9e1",
    color: "#666",
    fontSize: "0.875rem",
  } as const,
};

export default function Track3SubmissionPage() {
  return (
    <main id="main-content" style={styles.page}>
      <div style={styles.wrap}>
        <section style={styles.hero}>
          <span style={styles.badge}>Track 3 · Google for Startups AI Agents Challenge</span>
          <h1 style={styles.h1}>Velora — A2A interoperability layer for multi-agent enterprise coordination.</h1>
          <p style={styles.lede}>
            A customer messages the business on WhatsApp. Velora&apos;s Customer Agent (Gemini 2.5 Flash
            via Vertex AI) sells, charges, invoices and ships — zero humans in the loop. The owner
            directs everything from one chat. Questions that need reasoning go to a Supervisor Agent:
            Claude Haiku 5.5 via the Anthropic API answers first (text only, no tool calls), with
            Gemini via ADK as fallback, able to delegate to the specialist sub-agents. Supervisor · Customer Agent · 8 A2A specialist sub-agents · Onboarding — separated by a latency contract.
          </p>
          <Link href="https://somosvelora.com" style={styles.cta}>
            Open the live demo →
          </Link>
          <Link href={REPO} style={styles.ctaSecondary}>
            View source on GitHub
          </Link>
        </section>

        <section style={styles.section}>
          <h2 style={styles.h2}>Mandatory technologies</h2>
          <p style={{ color: "#555", marginBottom: "1.5rem" }}>
            All eight Track 3 mandatory technologies are implemented. Six are active in
            production; two are implemented and wired but feature-flagged for cost control
            (`USE_EMBEDDINGS`, `USE_AGENT_ENGINE`).
            Each item below links to evidence (file, line number, or live endpoint).
          </p>
          {MANDATORY_TECH.map((item) => (
            <div key={item.label} style={styles.card}>
              <p style={styles.cardLabel}>{item.label}</p>
              <p style={styles.cardDetail}>{item.detail}</p>
              <a href={item.proof} style={styles.link} target="_blank" rel="noopener noreferrer">
                {item.proof.replace(/^https?:\/\//, "")}
              </a>
            </div>
          ))}
        </section>

        <section style={styles.section}>
          <h2 style={styles.h2}>Submission scope</h2>
          <p style={{ color: "#555", marginBottom: "1.5rem" }}>
            Velora is a pre-existing Argentine SMB SaaS. The Track 3 submission is the multi-agent
            orchestration layer authored exclusively during the Contest Period: ADK wrappers, A2A
            protocol, Vertex AI Search grounding, pgvector RAG, and Agent Engine deployment. See
            the delineation document below for exact files, first-commit dates, and verification
            commands a judge can run.
          </p>
          {QUICK_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              style={styles.linkRow}
            >
              <div style={styles.linkLabel}>{link.label} →</div>
              <p style={styles.linkNote}>{link.note}</p>
            </a>
          ))}
        </section>

        <section style={styles.section}>
          <h2 style={styles.h2}>How to evaluate in 60 seconds</h2>
          <ol style={{ color: "#444", paddingLeft: "1.5rem" }}>
            <li>
              Open the live demo at{" "}
              <a href="https://somosvelora.com" style={{ ...styles.link, fontFamily: "inherit" }}>
                somosvelora.com
              </a>
              . The landing page is in Spanish (the product&apos;s target market). The language
              switcher on the landing page toggles between Spanish and English. The owner dashboard
              requires authentication — contact gestiones@somosvelora.com for access credentials.
            </li>
            <li>
              Hit{" "}
              <a
                href="https://somosvelora.com/.well-known/agent-card.json"
                style={{ ...styles.link, fontFamily: "inherit" }}
              >
                /.well-known/agent-card.json
              </a>{" "}
              to see the A2A protocol declaration with two skills (supervisor, employee-event-router)
              and contracts.
            </li>
            <li>
              Read{" "}
              <a
                href={`${REPO}/blob/main/docs/SUBMISSION_DESCRIPTION.md`}
                style={{ ...styles.link, fontFamily: "inherit" }}
              >
                docs/SUBMISSION_DESCRIPTION.md
              </a>{" "}
              for the pitch and the &ldquo;why multi-agent&rdquo; section.
            </li>
            <li>
              Verify Contest Period scope by running the git log command in{" "}
              <a
                href={`${REPO}/blob/main/docs/CONTEST_PERIOD_WORK.md`}
                style={{ ...styles.link, fontFamily: "inherit" }}
              >
                docs/CONTEST_PERIOD_WORK.md
              </a>{" "}
              against a fresh clone.
            </li>
          </ol>
        </section>

        <JudgeQuerySection />
        <GeminiCliSection />
        <BusinessMetricsSection />

        <footer style={styles.footer}>
          <p>
            Submitted by Carlos Rossi · entrant ·{" "}
            <a href="mailto:gestiones@somosvelora.com" style={styles.link}>
              gestiones@somosvelora.com
            </a>
          </p>
          <p>
            Submission video: see{" "}
            <a href={`${REPO}/blob/main/docs/SUBMISSION_DESCRIPTION.md`} style={styles.link}>
              docs/SUBMISSION_DESCRIPTION.md
            </a>{" "}
            (v4 final, under 2 minutes — dual adversarial review APPROVED June 11).
          </p>
        </footer>
      </div>
    </main>
  );
}
