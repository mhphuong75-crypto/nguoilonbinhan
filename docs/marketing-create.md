# Marketing Create pilot — 14/12/2026

The dashboard's Marketing / Duyệt tab now uses shared Supabase marketing_briefs records. The old campaign_posts / decision_slips UI remains in a separate expandable section.

Brief authors enter one free-text brief and a media folder URL. Existing NLBA users can create/read their own briefs; existing Campaign Desk roles can read the team's briefs. Only anvu@meschool.vn with the existing duyet role can approve new brief/creative decisions. No role memberships were changed. Raw brief edits invalidate approval and variants, increase revision, and retain an audit snapshot.

## Actual connectivity

- Shared brief saving, loading, versioning, approval: connected.
- Create: output/review screen; no manual headline, caption, media-ID or plan form.
- Direct media uploads: connected via private marketing-media bucket. Brief authors and An Vũ may upload; existing Campaign Desk readers can review within their existing access. SharePoint is optional.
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

## Direct media uploads — 15/12/2026

Users select, drag/drop or paste media in the brief. A new brief is saved first to establish ownership; selected files upload sequentially with immutable UUID paths <uploader>/<brief>/<file>.<ext>, upsert=false. Each successfully uploaded file is attached immediately via a revision/status compare-and-swap. Failed uploads remain in the queue and retry only failed files. If upload succeeds but attachment fails, the same path is retained in memory for retry; do not claim the file is attached until the manifest update succeeds. After refreshing the page, pending browser File objects must be selected again.

Limits: JPEG/PNG/WEBP/MP4/MOV/WEBM, 50 MiB/file, 20 files and 250 MiB/brief. Browser checks extension, MIME, size and file signature; bucket enforces MIME and size. Before adding manifest entries, the database verifies actual storage metadata, matching brief path, size, MIME and consent attestation. User consent is an attestation, not a replacement for the organization's underlying consent records.

The bucket is private. Storage RLS allows insert only for the caller's UUID and an editable brief; read uses existing brief/Campaign Desk access. No client update/delete policies exist. View uses a 300-second signed URL and is not persisted as a public URL. Removing an attachment only removes it from the current brief; old media references are kept in the revision audit. No original storage files are deleted by this release. Abandoned upload objects remain private; a retention/cleanup process is not included.

The brief guard accepts either uploaded media or a SharePoint URL. Adding/removing media resets approval and options and increments revision. The generation worker must consume media_files, reading objects with server-side authorization. No automatic text/image/video generation or Meta activation was added.

Verification: tests/marketing-media-db.sql uses synthetic storage metadata inside a transaction ending in rollback, and tests/marketing-create.cjs validates file/MIME/size/count limits. Browser QA used real local File objects against a deliberately mocked upload/DB API: consent gating, partial failure, retry, attached counts and approval without SharePoint. This does not constitute a byte-upload integration test under An Vũ's real session.

## File selection visibility fix — 15/12/2026

The previous module remounted and cleared its pending File objects whenever the dashboard redrew. It also rebuilt the native file input after selection, making that input say no file selected even when its File objects remained in the queue. Validation errors appeared only in the header.

The dashboard now preserves the Marketing DOM node across loading/redraw, scoped to the currently signed-in account. Mount is idempotent for the same account/root and preserves draft/upload state on a replacement root. First-load data refresh also preserves files selected while the request is in flight. Changing accounts clears the state.

A dedicated picker button opens a hidden native input without rerendering while the chooser is open. Selected filenames/count/status now appear inside the drop zone. Invalid files appear there with specific reasons; valid files in the same selection are still accepted. Pending file objects survive dashboard refresh/filter changes, but cannot survive a full browser reload or close; saved files remain in the private bucket.

Validation: node tests/marketing-file-selection.cjs covers same/new-root remounts, waiting-file/draft preservation, no rerender on opening picker, inline rejection of HEIC, mixed valid/invalid selections, and account isolation. Existing upload constraints, parser and script syntax checks remain passing. No storage permissions or generation behavior changed.


## Plain-language review and prepared poster drafts — 15/12/2026

The current Kim Ma / Quoc Tu Giam brief has two manually prepared typography/abstract poster drafts. No uploaded video frames were inspected or used. The captions discuss the brief's safe environment and invitation to visit; no Egao farm claims. Confirm exact offer conditions and supply official logo before publishing. This does not connect an automatic generation worker or Meta.

Private poster bytes live in RLS-protected marketing_designs/marketing_design_chunks, never in the public repository. The viewer and inline reader require an existing signed-in session. Ordered chunk count, MIME and source revision are checked. Browser users have SELECT only. This small draft-preview mechanism is not a replacement for a media rendering/storage pipeline.

Drafts are visible before brief approval, explicitly labeled. An Vu must approve the brief before selecting a valid current-version option. Content or asset edits still invalidate options. The server revalidates option count, revision, media approval, HTTPS URL and plan. Legacy posts and budget sample decisions remain in a separate collapsed area with simple labels, no passing checklist score implying publishing readiness.

Validation: parser regression covers both campuses, advertising-message label, campaign dates versus opening date; reader tests reject incomplete, unordered, stale or inaccessible designs. Existing picker/session-isolation tests remain required.


## Real media template studio — 15/12/2026

Create opens marketing-studio.html for An Vu after brief approval. It reads the first three consented source assets, renders two PNG poster variants with Canvas, and records a silent 15-second WebM if those assets include video. Contain-fit avoids cropping faces. Source file provenance is stored per option. No face edits, synthetic scenes, voice, music, semantic scene analysis or OpenAI API. Text is a brief-derived template, not autonomous brand copywriting. Plain ME SCHOOL typography is not the official logo.

The dedicated RPC permits An Vu only, locks the approved brief, compares revision and updated_at, validates immutable stored output paths, MIME/size and source membership, then sets options_ready without approving content. Prior options enter history. The narrow SECURITY DEFINER RPC is needed to write worker-owned options; there are no browser UPDATE grants for options. No service credential is sent to the browser. Asset edits retain existing invalidation. Failed/incomplete runs do not publish options; already uploaded orphan draft files remain private.

Rendering runs in the active browser tab: closing/hiding it interrupts video generation. No third-party render charge; storage, bandwidth and device use remain. Browser MIME/codec support varies. This version exports WebM rather than MP4. Validate on target browsers and real user sessions before treating output as campaign-ready.

See docs/me-content-style.md for a source-bounded preliminary guide from public Facebook content. Saving this guide does not add AI understanding to the renderer.

## New options first and Meta preparation — 17/12/2026

Approving a brief archives pre-existing options into history and clears active options. Pending briefs do not show old drafts. The Create action is at the beginning of Phương án mới; only options_ready products can be selected. No previously supplied mockup is reused as a newly rendered product.

Approving creative creates an idempotent internal marketing_meta_draft_requests row tied to brief revision and selected option. Account 2786715471566158 and Business 1075106443960133 come from the user-provided Ads Manager URL; they are not proof of API authorization. The old ad ID in that URL is only a reference and must never be overwritten. Desired status is constrained to PAUSED. The snapshot explicitly marks budget_approved=false: brief proposal and content approval do not authorize spending. Missing Page ID, Meta authorization, objective, targeting, conversion destination, approved cap and effective schedule block creation. A browser client cannot write request states or provider IDs. Brief/option changes cancel pending requests or mark existing/processing external work for review.

This is a durable preparation stage, not a connected Meta worker. No Meta ad has been created and no notification was sent. To finish: securely authorize Meta server-side with ads-management permissions, verify Page/account access, add a reviewed campaign plan, then build/test an idempotent worker that creates campaign, adset and ad with PAUSED, records real returned IDs, rechecks revision before each write and reads delivery status back before recording created_paused. Never call enable/ACTIVE. Video WebM output needs validated ingestion/transcoding support. Do not place tokens in repository, browser, request snapshot or chat.
