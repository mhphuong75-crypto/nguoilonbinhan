# Marketing Create pilot — 14/12/2026

The dashboard's Marketing / Duyệt tab now uses shared Supabase marketing_briefs records. The old campaign_posts / decision_slips UI remains in a separate expandable section.

Brief authors enter one free-text brief and a media folder URL. Existing NLBA users can create/read their own briefs; existing Campaign Desk roles can read the team's briefs. Only anvu@meschool.vn with the existing duyet role can approve new brief/creative decisions. No role memberships were changed. Raw brief edits invalidate approval and variants, increase revision, and retain an audit snapshot.

## Actual connectivity

- Shared brief saving, loading, versioning, approval: connected.
- Create: output/review screen; no manual headline, caption, media-ID or plan form.
- SharePoint: not connected; a pasted folder URL is a reference, not authorization.
- AI text generation, poster rendering and video rendering: no worker configured.
- Therefore approving a brief sets waiting_connections, not generating or options_ready. No dummy variants are inserted.
- Meta creation and notifications: not connected. Nothing in this release can activate ads or send messages.

## Worker contract to implement next

A trusted server worker must take an approved brief revision, re-validate its raw brief (the browser parser is only an aid), and access only the authorized folder and approved media. It must store actual source IDs, consent scope/expiry and source versions. No credentials belong in the browser, repository or brief fields.

Return 2–3 variants to options only after artifacts actually exist. Each needs id, title, caption, cta, rationale, render_url (HTTPS poster/video product URL), media_approved=true, source_revision equal to the brief revision, and plan object (channel, account, objective, audience, schedule, budget, KPI, stop conditions). No stock example URLs or scripts masquerading as completed media. Service updates must include a revision/status compare-and-swap to reject stale worker results.

Keep approved media accessible through existing authorization/signed URLs; do not make a private folder public. Respect source permissions, child-image consent and music rights. Detect changed/removed/expired media and block approval. An Vũ selects and approves a variant or requests a revision; An Vũ does not produce it manually.

Ad creation may be connected later only as PAUSED at campaign, adset and ad level, with a read-back check. Đức Anh activates manually. Notification delivery must report actual success or failure, never just a status label.

## Verification

node tests/marketing-create.cjs
node tests/marketing-brief-parser.cjs

The database tests in tests/marketing-create-db.sql run inside a transaction ending in ROLLBACK: author save; An Vũ-only approval; unauthorized variant tampering blocked; raw-brief changes invalidate approval; unrelated accounts cannot read; anon denied. No test briefs remain in the production database.
