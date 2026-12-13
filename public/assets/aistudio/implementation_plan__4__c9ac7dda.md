# Hybrid Real-Time Agentic Swarm: Local Brain + Gemini Execution Engine

This plan transforms the **HANDS & HEAD × RAWx** Agentic Mode from simulated timers and regex filters into a live, dual-brain multi-agent orchestration system. Every natural-language command submitted by the operator executes real mutations across **Products, Orders, Suppliers, Couriers, and Storefront Themes** using sub-15ms **Local Brain** vault intelligence paired with **Gemini** function calling and live **SSE** streaming progress.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> All three core workflow decisions below reflect your confirmed choices. Review the **Hybrid Auto escalation threshold** and **Pre-Run Rollback Safeguard** below before approving build execution.

- **Brain Collaboration (Confirmed — Hybrid Auto)**:
  - **Local Brain (`0–15ms`)** runs first on every task to index live store context, answer instant single-intent queries across `15,254+` customers and `2,761+` suppliers, and perform deterministic storefront rhythm/currency transforms.
  - **Gemini Cloud Brain (`gemini-4-hydrogen`)** activates automatically for multi-step reasoning, creative bilingual (`EN / BN`) storefront copy, multi-record mutations, courier/supplier comparisons, and cross-module workflows—with automatic graceful fallback to Local Brain if offline.
  - Operators can also pin **Local Only** or **Gemini Deep** directly from the mode selector, or click **Escalate to Gemini** on any instant Local result.
- **Live Store Action Scope (Confirmed — Full Store Actions)**:
  - Swarm agents gain structured tool access to create/update **Products** and branch stock, advance or create **Orders**, generate **Supplier RFQs**, quote and book **Couriers** (`Steadfast`, `Pathao`, `RedX`, `DHL`, `FedEx`), create **Discounts & CMS Metaobjects**, and build or update live **Theme Sections** and copy tokens.
- **Real-Time Progress UX (Confirmed — Live Stream + Instant Undo)**:
  - Every run streams step-by-step **Agent Handoffs**, **Tool Invocations** (with inspected arguments), **Live Patches Applied**, and a one-click **Undo / Revert Run** snapshot restore button.

---

## 1. Overview & Core Concept

### A. What It Does & Why Existing Flows Were Stuck
Right now, the platform has two disconnected agentic layers: a deterministic client-side layout & vault query engine and a single-shot cloud endpoint whose returned copy/plan is discarded in favor of static timers, while the 4 workspace agents (`Order`, `Supplier`, `Catalog & CRM`, `RAWx Stage`) can only search local arrays via regex patterns.

This upgrade connects those layers into one closed-loop **Task → Context Grounding → Multi-Agent Tool Execution → Live Store Mutation → Audit & Rollback** pipeline:
- **Home Command Bar, Agentic Swarm Deck, and Swarm Drawer** all dispatch into the same unified **Hybrid Agent Orchestrator**.
- **6 Pipeline Agents** (`ORCHESTRATOR`, `EYE-VISION`, `SECTION-ARCHITECT`, `CMS-METAOBJECT`, `COMMERCE-SYNC`, `QA-SENTINEL`) and **4 Operations Agents** (`Order Agent`, `Supplier Agent`, `Catalog & CRM Agent`, `RAWx Stage Agent`) invoke real tool actions instead of simulated status badges.

### B. Target Persona & Key Value
Built for **store founders, catalog merchandisers, and fulfillment managers** running high-velocity D2C/B2B operations in Bangladesh and globally. Instead of clicking across five tabs to add products, draft wholesale RFQs, quote couriers, and launch an Eid or seasonal storefront banner, a single prompt executes the entire workflow live in seconds while keeping protected customer baselines safe.

---

## 2. User Experience & Visual Design

### A. Key User Flows (Prompt to Live Execution)
1. **Prompt & Brain Mode Selection**:
   - User types a natural-language task (or picks an EN/BN quick directive) in the **AI Command Stage** or **Agentic Workspace** with brain mode set to **Hybrid Auto** (default), **Local Only**, or **Gemini Deep**.
2. **Instant Local Grounding (`< 15ms`)**:
   - Local Brain immediately scans the customer, supplier, product, order, and visual-memory indexes.
   - *Fast Path*: Pure lookup commands (e.g., `"Gazipur knitwear MOQ <= 300"`, `"Top VIP Dhaka buyers"`) resolve on screen instantly with a non-intrusive **Escalate to Gemini** action alongside the results.
   - *Complex Path*: Multi-step or creative commands stream straight into the **Live Agent Execution Feed**.
3. **Live Streaming Trace**:
   - As each agent activates, the stream renders live cards in real time:
     - Active Agent Badge & Bilingual Status (`ORCHESTRATOR → SUPPLIER → CATALOG → THEME-STUDIO`)
     - Expandable **Tool Call Row** showing tool name, structured parameters, target record count, and live completion state (`Running` → `Applied` / `Skipped`)
     - Streaming summary narrative in the store's active language (`EN` or `BN`)
4. **Post-Run Verification & Rollback**:
   - Completed mutations appear immediately in the live **Products**, **Orders**, **Suppliers**, **Theme Preview**, and **RAWx Live Activity Widget**, accompanied by a persistent **Revert Run** button that restores the exact pre-run snapshot if needed.

### B. Visual Identity & Theme
- **Aesthetic Direction**: High-precision utilitarian command deck in the existing **Obsidian Dark** surface system, built for dense operational telemetry without visual clutter.
- **Color Palette & Mood**:
  - Canvas (`#06060b`), elevated command surface (`#08080e`), active stream row (`#0d0d16`), and hairline structural borders (`rgba(255,255,255,0.09)`).
  - Semantic accents strictly budgeted: **Crimson (`#e11d48`)** for primary execute triggers, **Emerald (`#10b981`)** for committed tool patches and Local Brain instant hits, **Muted Gold (`#facc15`)** for Gemini escalation and stock/pricing changes, and **Cyan/Violet (`#38bdf8` / `#a78bfa`)** strictly for active streaming indicators.
- **Typography & Spatial Discipline**:
  - Tabular monospace numerals (`tabular-nums`) for every latency timer (`11ms`), stock delta, order total, and step index; uppercase tracked micro-labels (`10px–11px`) for agent identifiers; zero italics; zero pill clutter around metadata rows; clean single-elevation cards without nested boxes.
- **Interactive Feedback & Motion**:
  - Active tool rows pulse gently with a single hairline progress indicator while awaiting server or vault resolution; errors surface inline with cause, skipped step details, and a one-click **Retry with Gemini** or **Fallback to Local Brain** control.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Hybrid Auto Intent Router (`Local Fast` + `Gemini Complex`)**
  - *Chosen Approach*: Run deterministic Local Brain classification and vault indexing on every prompt first (`0–15ms`), answering single-intent read/filter/layout-shuffle prompts locally while routing multi-step, generative, or cross-domain prompts to Gemini with compact grounded context.
  - *Why*: Eliminates wasted API latency and token cost on routine `15K+` customer/supplier lookups while giving Gemini rich, exact IDs and inventory facts instead of raw database dumps.
  - *Alternatives Considered*: Routing every keystroke or search to Gemini cloud (too slow at `2–5s` for catalog lookups and fails offline).

- **Decision 2 — Two-Phase Server/Client Tool Dispatch Loop**
  - *Chosen Approach*: Express hosts the SSE Gemini orchestration endpoint with typed `FunctionDeclaration` tool schemas; server-resident operations (rate quotes, audit logging, server-backed courier/POS operations) execute directly on the backend, while client-held Workspace operations (Theme Studio sections, local/Firestore Vault mutations, active storefront tokens) emit structured tool actions over the SSE stream to the client executor, which applies them live and acknowledges results back to complete multi-turn reasoning.
  - *Why*: Respects the true architecture where POS/courier adapters live server-side while the 3-pane Theme Studio, IndexedDB Vault, and Firestore listeners live interactively in the client workspace.
  - *Alternatives Considered*: Moving the entire Theme Studio AST and 15K-row vault exclusively to synchronous server memory (would break live theme preview responsiveness and offline safety).

- **Decision 3 — Full Store Write Access Guarded by Pre-Run Snapshot & Immutable Customer Base**
  - *Chosen Approach*: Before the first mutating tool runs, the orchestrator captures an in-memory & persistent **Pre-Run Rollback Snapshot** covering affected products, orders, supplier RFQs, metaobjects, and theme sections, while strictly blocking destructive overwrites on immutable protected baseline customer addresses.
  - *Why*: Lets merchants empower agents with real write authority (`Create`, `Update`, `Dispatch`, `Publish Draft`) without risking accidental corruption of core business records.
  - *Alternatives Considered*: Read-only dry runs requiring manual confirmation per field (breaks the fluid "type a task and watch it work" workflow).

---

## 4. Technical Architecture & Data Strategy

### A. System Architecture & Live Stream Loop

```
┌─────────────────────────────────────────────────────────────────────────┐
│ USER PROMPT (AI Home Command Bar / Agentic Swarm Deck / Flow Workspace) │
└────────────────────────────────────┬────────────────────────────────────┘
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 1. LOCAL BRAIN PRE-FLIGHT & CONTEXT COMPACTOR (0–15ms, Client)          │
│    • Scores prompt intent & complexity (Lookup vs. Multi-Step Action)   │
│    • Extracts compact grounded IDs from Customer/Supplier/Order/SKU     │
│      vault + active Theme & Visual Memories                             │
└──────────────┬────────────────────────────────────────┬─────────────────┘
               │ Single-Intent Fast Query / Offline     │ Complex / Multi-Step / Gemini Mode
               ▼                                        ▼
┌──────────────────────────────┐     ┌────────────────────────────────────┐
│ 2A. LOCAL BRAIN EXECUTOR     │     │ 2B. EXPRESS GEMINI SSE STREAM      │
│ • Vault filter & scoring     │     │ • Model: gemini-4-hydrogen         │
│ • Deterministic section/SKU  │     │ • Typed FunctionDeclaration tools  │
│   & bilingual copy synthesis │     │ • Streams SSE: thinking / step /   │
│ • Emits live local trace     │     │   tool_call / copy_delta / done    │
└──────────────┬───────────────┘     └──────────────────┬─────────────────┘
               │                                        │ Tool Call Dispatches
               └───────────────────┬────────────────────┘
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ 3. UNIFIED WORKSPACE TOOL DISPATCHER + PRE-RUN ROLLBACK SNAPSHOT        │
│    ┌─────────────────┬──────────────────┬───────────────┬─────────────┐ │
│    │ Products & Stock│ Orders & Couriers│ Suppliers RFQ │ Themes & CMS│ │
│    │ • Add/Edit SKU  │ • Create/Advance │ • Match MOQ   │ • Sections  │ │
│    │ • Branch Stock  │ • Steadfast/     │ • Draft RFQ   │ • Copy/BGN  │ │
│    │ • Pricing Tiers │   Pathao/RedX/   │ • Lead Times  │ • Metaobj.  │ │
│    │                 │   DHL/FedEx Rate │               │ • Discounts │ │
│    └────────┬────────┴────────┬─────────┴───────┬───────┴──────┬──────┘ │
└─────────────┼─────────────────┼─────────────────┼──────────────┼────────┘
              ▼                 ▼                 ▼              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ LIVE STATE SINKS: Vault + Firestore Sync + Theme Studio + Audit Feed    │
│ • Instant UI refresh across modules • Persistent One-Click Revert Run   │
└─────────────────────────────────────────────────────────────────────────┘
```

### B. Typed Agent Tool Surface (12 Core Capabilities)
Agents coordinate through deterministic tool contracts validated before execution:
- **Catalog & Inventory**: `search_vault_catalog`, `create_or_update_product`, `adjust_branch_stock`
- **Orders & Fulfillment**: `query_orders`, `create_draft_order`, `update_order_status`
- **Couriers & Logistics**: `quote_courier_rates` (`Steadfast`, `Pathao`, `RedX`, `DHL`, `FedEx`), `dispatch_courier_shipment`
- **Suppliers & Sourcing**: `search_suppliers`, `create_supplier_rfq`
- **Storefront Themes & CMS**: `upsert_theme_section` (plus rhythm shuffle & bilingual `EN/BN` copy tokens), `upsert_cms_metaobject_or_discount`

### C. Interactive Component & State Mapping
- **Brain Mode Selector (`Hybrid Auto` / `Local` / `Gemini`)**: Updates the active swarm brain preference persisted across the Command Stage, Swarm Deck, and Flow Workspace without resetting running history.
- **Unified Agent Runner**: Replaces static timeouts with a real async stream consumer listening to SSE frames (`agent_phase`, `tool_call`, `tool_result`, `narrative_chunk`, `complete`, `error`), updating per-agent status badges, elapsed `tabular-nums` counters, and live tool logs.
- **Two-Turn Multi-Step Tool Loop**: When Gemini emits one or more `functionCalls` targeting workspace state, the client executes those tools inside the **Snapshot-Protected Dispatcher**, immediately streams live patches to UI stores, and either finishes (for terminal mutations) or posts back compact `functionResponse` payloads (preserving conversation history and signatures) for follow-up synthesis—capped by a strict max-step guard to prevent infinite loops.
- **Snapshot & Revert Manager**: Captures a compact diff-able pre-run checkpoint before the first mutating tool executes; clicking **Revert Run** restores affected catalog items, order statuses, RFQs, metaobjects, and theme sections while logging the reversal event to the live activity feed.

### D. Verification Strategy
- Ensure TypeScript strict typing, schema validation on every incoming tool argument payload, clean SSE abort/cancellation when the user stops a run mid-stream, graceful offline degradation to Local Brain, and end-to-end verification across both fast local queries and multi-tool Gemini workflows before finishing implementation.
