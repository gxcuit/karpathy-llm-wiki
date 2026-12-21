---
name: karpathy-llm-wiki
description: "Manual invocation only. Maintain an Obsidian LLM wiki: ingest new sources, compile existing raw notes, query or lint. Never select automatically based on topic, wording, or file changes."
disable-model-invocation: true
---

# Karpathy LLM Wiki

Run only when the user explicitly invokes this skill (e.g. `/skill:karpathy-llm-wiki` in Pi or `/karpathy-llm-wiki` in Claude Code). A mention of the wiki, a URL, or a new file is not an invocation. If invoked without a task, ask what to do.

## Choose the operation

- **Compile** — the user asks to organize material already in `raw/`. Read the specified files in place, then follow the shared workflow starting at Triage. Skip Ingest entirely, even if the note includes a URL. Never refetch, copy, rename, or normalize an existing raw file. Accept user-saved Markdown without template metadata; use Unknown for missing attribution or dates. If the requested file is missing or ambiguous, ask instead of fetching a replacement.
- **Ingest** — the user asks to add a new external source. Fetch it once, then use the shared compilation workflow.
- **Query / Lint** — answer or check the wiki without ingesting or compiling sources. Merely saving a file in `raw/` does not request compilation.

Core ideas from Karpathy:
- "The LLM writes and maintains the wiki; the human reads and asks questions."
- "The wiki is a persistent, compounding artifact."

## Architecture

Under the user's project root:

**notes/** — Optional personal notes written by the user. Treat them as read-only unless the user explicitly asks to change them. Do not create, edit, rename, move, or delete notes as part of wiki maintenance. Approval of a wiki page plan does not authorize changes to `notes/`.

**raw/** — Immutable source material. You read, never modify. Organized by topic subdirectories (e.g., `raw/machine-learning/`).

**wiki/** — Compiled knowledge articles. Confirm the page plan before creating or updating articles. Organized by topic subdirectories, one level only: `wiki/<topic>/<article>.md`. Contains two special files:
- `wiki/index.md` — Global index. One row per article, grouped by topic, with link + summary + Updated date.
- `wiki/log.md` — Append-only operation log.

**SKILL.md** (this file) — Schema layer. Defines structure and workflow rules.

Templates live in `references/` relative to this file. Read them when you need the exact format for raw files, articles, archive pages, or the index.

### Initialization

Initialize only for Ingest or Compile, after confirming the input. Check what exists first. Prepare `raw/` as needed for Fetch, but defer `wiki/` initialization until the page plan is confirmed. Create only what is missing; never overwrite existing files:

- `raw/` directory (with `.gitkeep`)
- `wiki/` directory (with `.gitkeep`)
- `wiki/index.md` — heading `# Knowledge Base Index`, empty body
- `wiki/log.md` — heading `# Wiki Log`, empty body

If Query or Lint cannot find the wiki structure, tell the user: "Compile an existing raw note or ingest a new source first." Do not auto-create.

## Obsidian links and citations

Open the project root containing both `raw/` and `wiki/` as the Obsidian vault. Obsidian supports both Markdown links and Wikilinks; use **Wikilinks** for new internal references in articles, metadata, archives, the index, logs and query citations. Use vault-relative paths without a leading slash or the final `.md` to distinguish similarly named notes.

- Note: `[[wiki/ml/attention]]`; display text: `[[wiki/ml/attention|Attention]]`.
- Heading: `[[wiki/ml/attention#Overview|Summary]]`; existing block: `[[raw/ml/paper#^result-1|Evidence]]`. Verify the target; never add block IDs to immutable sources.
- Cite a claim next to the relevant text, e.g. `[[raw/ml/paper#Results|Original results]]`. For a direct quotation, use a `> ` blockquote and put the citation on a separate line outside the quote. Embed only when showing the actual excerpt: `![[raw/ml/paper#^result-1]]`.
- In a Markdown table, escape the alias separator: `[[wiki/ml/attention\|Attention]]`. External URLs remain `[label](https://example.org)`.

Obsidian Help: [Internal links](https://obsidian.md/help/links), [Embed files](https://obsidian.md/help/embeds), [Tables](https://obsidian.md/help/advanced-syntax).

## The Grounding Invariant

Every load-bearing fact in wiki/ — numbers, dates, direct quotes — exists verbatim in the raw/ files linked by that article's Raw field. Compile *establishes* this invariant (locate before you write); lint *verifies* it (`scripts/check_evidence.py` greps the high-signal literals — suffixed or large numbers, decimals, ISO dates, longer quotes — in the linked raws; the compile-time locate-before-write rule covers the rest). Because raw/ is immutable, a verified article stays verified; the script re-checks the whole wiki in seconds, so there is no incremental state to maintain.

---

## Ingest

Only for new sources. After Fetch, continue to Triage with the operation label `ingest`.

### Fetch (raw/)

1. Get the source content using whatever web or file tools your environment provides. If nothing can reach the source, ask the user to paste it directly.

2. Pick a topic directory. Check existing `raw/` subdirectories first; reuse one if the topic is close enough. Create a new subdirectory only for genuinely distinct topics.

3. Save as `raw/<topic>/YYYY-MM-DD-descriptive-slug.md`.
   - Slug from source title, kebab-case, max 60 characters.
   - Published date unknown → omit the date prefix from the file name (e.g., `descriptive-slug.md`). The metadata Published field still appears; set it to `Unknown`.
   - If a file with the same name already exists, append a numeric suffix (e.g., `descriptive-slug-2.md`).
   - Include metadata header: source URL, collected date, published date.
   - Preserve original text. Clean formatting noise. Do not rewrite opinions.

   See `references/raw-template.md` for the exact format.

## Confirm the page plan

Whenever an operation would create or update wiki pages, **ask the user to confirm the page count and topics before writing anything under `wiki/`**. Ask every time, even for a single existing page. Read-only queries and operations that touch only the index or log need no page plan.

1. Review the inputs and affected articles. Give each page one focused subject. If adding the material would bury independent topics in a long page, propose a split and explain why. Keep closely related details as sections; don't create a page per keyword.
2. State the total number of distinct pages affected by this request, excluding the index and log. List each page once with **New** or **Update**, its title, and a sentence describing what it will cover. Include cascade updates.
3. Ask whether to proceed or change the count or topics. **Stop and wait for explicit confirmation.** If the plan changes, present the revised list and get confirmation again before proceeding. Only write within the approved scope.

Example:

> I propose 2 pages (1 new, 1 update):
> 1. **Update — Attention:** Explain how queries, keys and values determine attention weights.
> 2. **New — KV caching:** Cover reuse during decoding and the memory trade-off.
>
> Does this split work, or would you change the page count or topics?

## Shared workflow: Ingest and Compile

Triage all inputs, confirm one combined page plan, then compile the sources sequentially. Use the label `compile` for existing raw files and `ingest` for newly fetched ones.

### Triage

Search the full wiki for the raw path, title, key entities, synonyms and affected claims. Identify cascade updates and conflicts for the page plan. State each source's disposition:

- **New** — propose new articles for subjects not yet covered.
- **Update** — propose revisions to existing articles.
- **Disputed** — contradicts existing content; may combine with New or Update (see Compile for conflict annotation).
- **No material** — adds no knowledge beyond what the wiki already holds. Keep the raw file and log it at Record changes. Skip compilation for this source.

New, Update, and Disputed may be combined. No material is exclusive.

### Compile (wiki/)

Follow the confirmed page plan. Reuse articles that already cover a subject. One source may support several pages, and several sources may support one page. List each supporting source once in each relevant article's Raw field.

Link existing concept pages inline or in See Also; record secondary concepts in the `Keywords` field, using plain text when no page exists. Do not create stub pages.

In all cases, check for factual conflicts: if the new source contradicts existing content, mark the contested claims with a **Status: Disputed** block (see `references/article-template.md`). When the conflicting content lives in separate articles, mark both and cross-link them.

**Source fidelity.** Every number, date, and direct quote must be located in the raw file (grep or read) *before* it is written; write the value exactly as found — if the source says 42K, write 42K, not 42,000. Derived values (sums, deltas, counts you computed) must show their components so each component is findable in raw. If you cannot locate a value, do not write its exact form; drop it or state it without precision.

See `references/article-template.md` for article format. Key points:
- Sources field: author, organization, or publication name + date, semicolon-separated.
- Raw field: semicolon-separated vault links, e.g. `[[raw/ml/paper|Paper]]`.
- Keywords field: e.g. `> Keywords: [[wiki/ml/attention|Attention]]; KV cache; decoding`.

### Cascade Updates

Update other existing pages only for material changes to their claims, not for passing mentions or shared keywords. Include the Raw link for any new supporting evidence. If you discover an affected page outside the confirmed plan, pause and confirm the revised plan before editing it. Each updated file gets its Updated date refreshed.

When the new source supersedes or contradicts an existing claim, keep the old claim for the record but mark it with a Status block (see `references/article-template.md`): **Outdated** when something newer replaces it, **Disputed** when sources disagree. Never silently rewrite history.

Archive pages are never cascade-updated (they are point-in-time snapshots).

### Record changes

Update `wiki/index.md`: add or update entries for every touched article. When adding a new topic section, include a one-line description. The Updated date reflects when the article's knowledge content last changed, not the file system timestamp. See `references/index-template.md` for format.

Append to `wiki/log.md`:

```
## [YYYY-MM-DD] <ingest or compile> | [[wiki/topic/article|Primary article title]]
- Disposition: <New; Update; Disputed>
- Raw: [[raw/topic/file|Source title]]
- Updated: [[wiki/topic/other|Updated article title]]
```

For multiple primary articles, repeat the entry for each. Omit `- Updated:` lines when no cascade updates occur. For a No material source, append only this entry. Use the same vault-relative path as in the Raw field:

```
## [YYYY-MM-DD] <ingest or compile> | no material: [[raw/topic/file]]
- Disposition: No material
```

Use the actual operation name and an unaliased raw Wikilink. The exact no-material heading is the machine-readable inventory key; the Disposition line remains required for a complete human-readable log entry.

### Research (multi-source ingest)

Use only when the user explicitly asks to research a topic or gather sources into the wiki. Ordinary knowledge questions go to Query, which never writes files.

1. Split the topic into a few angles. For each, search with a wide net — official names, abbreviations, and synonyms, not just the literal keywords.
2. For any core claim you expect to conclude, deliberately search the opposing side: failures, criticism, failed replications.
3. Save selected sources to raw/ as usual. Searching may run in parallel; compilation must not — compile one source at a time, because index.md, log.md, and cascade updates are shared state.

---

## Query

Search the wiki and answer questions. Examples after manual invocation:
- "What do I know about X?"
- "Summarize everything related to Y"
- "Compare A and B based on my wiki"

### Steps

1. Read `wiki/index.md` to locate candidate articles, then full-text search wiki/ with the topic's key terms *and their synonyms*. Never claim the wiki has no relevant content until both the index and the full-text search come back empty — and say that you searched.
2. Read the articles you found and synthesize an answer.
3. Prefer wiki content over your own training knowledge. Cite sources using `[[wiki/topic/article#Heading|Article Title]]` or a page link when no specific section applies.
4. Output the answer in the conversation. Do not write files unless asked.

### Archiving

When the user explicitly asks to archive or save the answer to the wiki:

1. Confirm the page plan, then write each approved topic as a new archive page. See `references/archive-template.md`. Keep the same vault-relative Wikilinks.
   - Sources: Wikilinks to the wiki articles cited in the answer.
   - No Raw field (content does not come from raw/).
   - File name reflects the query topic, e.g., `transformer-architectures-overview.md`.
   - Place in the most relevant topic directory.
2. Never merge into existing articles (archive content is a synthesized answer, not raw material).
3. Update `wiki/index.md` for each page. Prefix the Summary with `[Archived]`.
4. Append one entry per page to `wiki/log.md`:
   ```
   ## [YYYY-MM-DD] query | Archived: [[wiki/topic/archive|Page title]]
   ```

---

## Lint

Quality checks on the wiki. Three categories with different authority levels.

### Safe Fixes (auto-fix)

Identify safe fixes first. If any would edit articles, confirm the page plan before applying the fixes. Index-only fixes can proceed automatically:

**Index consistency** — compare `wiki/index.md` against actual wiki/ files (excluding index.md and log.md):
- File exists but missing from index → add entry with `(no summary)` placeholder. For Updated, use the article's metadata Updated date if present (for archive pages, the Archived date); otherwise fall back to file's last modified date.
- Index entry points to nonexistent file → mark as `[MISSING]` in the index. Do not delete the entry; let the user decide.
- Index entry's Updated differs from the article's metadata Updated (or Archived, for archive pages) → update the index entry to match the article.

**Internal links** — check Wikilinks, embeds and legacy internal Markdown links. Resolve vault paths separately from aliases and fragments; report missing headings or blocks rather than guessing. Preserve aliases and fragments when fixing paths. For wiki targets in article bodies, Sources and Keywords (except See Also, handled below):
- Target does not exist → search wiki/ for a file with the same name elsewhere.
  - Exactly one match → fix the path.
  - Zero or multiple matches → report to the user.

**Raw references** — every Raw field link and inline raw citation or embed must point to an existing raw/ file:
- Target does not exist → search raw/ for a file with the same name elsewhere.
  - Exactly one match → fix the path.
  - Zero or multiple matches → report to the user.

**See Also** — within each topic directory:
- Target of a See Also link does not exist → search wiki/ for a file with the same name elsewhere.
  - Exactly one match → fix the path.
  - Zero matches → remove the link (a dead cross-reference is not load-bearing).
  - Multiple matches → report to the user.

### Mechanical Reports (no fixes)

Run these mechanically with `python3 <skill-dir>/scripts/check_evidence.py <project-root>` (optionally followed by project-root-relative article paths to limit scope). Default scope is the whole wiki; the script is fast. Report findings; never auto-fix facts.

**Source fidelity** — reported suspects are candidates, not verdicts: derived values and product names may appear. Judge each against the raw context and report only real mismatches.

**Evidence errors** — articles the script cannot verify (missing Raw field, unresolvable Raw links, or Raw links escaping `raw/`). These always need a decision, not a fix from the script.

**Unreferenced raw files** — files logged with a No material disposition are excluded; everything else is a genuine backlog reminder.

### Judgment Reports (no fixes)

These rely on your judgment. Report findings without auto-fixing:

- Factual contradictions across articles
- Outdated claims superseded by newer sources but still presented without a Status block
- Missing conflict annotations where sources disagree
- Obviously missing cross-references between related articles (suggest them; do not add silently)
- Malformed Status blocks (Outdated missing its date, or either block missing its explanation; format reference: `references/article-template.md`)
- Orphan pages with no inbound links from other wiki articles
- Missing cross-topic references
- Repeated concepts that merit independent synthesis across sources, not isolated keywords
- Archive pages whose cited source articles have been substantially updated since archival

### Post-Lint

Append to `wiki/log.md`:

```
## [YYYY-MM-DD] lint | <N> issues found, <M> auto-fixed
```

---

## Conventions

- wiki/ supports one level of topic subdirectories only. No deeper nesting.
- Today's date for log entries, Collected dates, and Archived dates. Updated dates reflect when the article's knowledge content last changed. Published dates come from the source (use `Unknown` when unavailable).
- Each Ingest or Compile updates both `wiki/index.md` and `wiki/log.md` (No material updates only the log). Archive (from Query) updates both. Lint updates `wiki/log.md` (and `wiki/index.md` only when auto-fixing index entries). Plain queries do not write any files.
