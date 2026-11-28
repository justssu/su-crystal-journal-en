# Su's Magical Journal · Crystal Journal Pro (English)

English-only copy of the Turkish crystal journal (`~/Desktop/Su Kristal Defter`). Same stack (React 18 + TypeScript + Vite, TanStack Query, Supabase project `tjouaydmwmokbuomyyub`), same crystal/WebGL theme in `src/crystal/`. Dev port **5176** (launch config `notion-plus`). Folder `~/Desktop/Su Crystal Journal EN` (same code as `~/Desktop/su magical journal2`).

## Repos & deploy
- Public repo `justssu/su-crystal-journal-en` (remote `origin`, branch `main`). Live: https://justssu.github.io/su-crystal-journal-en/. The older repos su-magical-journal-studio / -pro belong to the previous folder.
- GitHub Pages: `https://busrasuhaydar.github.io/<repo>/`, workflow `deploy.yml`; Vite base comes from the repo name. `.env` is committed and holds only the Supabase URL + anon key (never add secrets).
- This Mac has two `gh` accounts; run `gh auth switch -u justssu` before pushing (switch back to `busrasuhaydar` afterwards). After a push check `gh run list`; if no run started, `gh workflow run deploy.yml`.

## Differences from the original
- All UI text is English; dates use English month/weekday names; locale `en-US`/`en-GB`; time zone is still Europe/Istanbul.
- Routes are English: `/calendar/{year,month,week,agenda}`, `/day/:date`, `/tasks`, `/projects/:slug/{overview,tasks,gallery,pages,notes,timeline,social,opportunities,contacts}`, `/opportunities/:id`, `/contacts`, `/ideas`, `/collections/:slug`, `/gallery`, `/files`, `/settings`, `/social`.
- `public/collections.json` (was `koleksiyonlar.json`); collection projects still use the DB slug prefix `koleksiyon-<slug>` (existing data).
- Deployed from this project: `backup`, `calendar-sync`. The other `supabase/functions/*` are translated but not deployed (the live ones are the original Turkish versions, shared with the original app).
- Existing DB rows keep their Turkish values (task categories, project titles, etc.).

## Rules carried over
- Single-record principle, soft delete (`deleted_at`), RLS with `owner_id`, `memory_entries` append-only.
- Every button has an icon (lucide-react); no overlapping/fixed-position items (exception: the user's own free layout, canvas items and menus on desktop); check 375px and desktop.
- New CSS goes at the END of `src/styles/crystal.css`; add new pages to `NAV` in `src/crystal/Nav.tsx`.
- Check = `npx tsc -p tsconfig.json`. Reply to the user briefly.

## Pro features (migrations 0009–0017)
- Backups: `backups` table + private `backups` bucket, edge function `backup` (deployed; cron `weekly-backup` Sun 03:00 UTC). Google Drive needs secrets `GOOGLE_DRIVE_CLIENT_ID` / `GOOGLE_DRIVE_CLIENT_SECRET` (redirect URI: `<SUPABASE_URL>/functions/v1/backup?drive_callback=1`).
- Shared block editor `src/components/editor/` (BlockEditor, PageView, PageTree, History, Backlinks). Journal = `pages.journal_day`; free pages = `pages.project_id is null`. `[[page:id|Title]]` tokens → `entity_links` (from_type `page_mention`).
- Full-text search RPC `search_content(q)`; trash RPC `trash_list()`. Trash keeps items until the user deletes them: do NOT run `0012_history_trash_purge.sql` (30-day purge).
- Offline: `src/lib/offline.ts` (IndexedDB query cache + write queue via custom supabase fetch).
- New tables: inbox_items, artworks, application_kit, tags, tag_links (all: owner_id, RLS sahip_erisimi, log_change, deleted_at, realtime, TABLE_KEYS). Print pages live outside the Shell under `/print/*`.

## Personalization & important features (migrations 0018–0019)
- Both are applied to the live DB (0019 in parts, without its `drop trigger` / `unschedule` lines).
- Packages added: `@dnd-kit/core|sortable|utilities` only.
- Layout prefs live in `profiles.ui_prefs` (`layout`, `home_presets`, `dock`, `nav_pins`, `sort`, `view`, `defs`, `calendar`, `look`, `recent_blocks`). Edit mode = `src/lib/layout.tsx` (`useLayout`, `EditableItem`, `Sortable`, dnd-kit). Definitions/calendar/look applied in `src/lib/defs.ts`. List manual order = `position` + RPC `set_positions` (`src/lib/listSort.tsx`).
- Editor: `blockParts.tsx` (toolbar, format bubble, plus menu, paste, embed), `extraBlocks.tsx` (drawing, button). Columns = `content.row/col`. Inline tokens `__u__ ~~s~~ ==h== {c:|} {h:|} {d:|}`.
- Custom RRULE: `src/lib/rrule.ts` ↔ DB `rrule_next` / `complete_task`. `@date` parser `src/lib/dateParse.ts` (TR+EN).
- Automations: table `automations`, triggers `run_automations`, cron `date-automations`. Edge function `calendar-sync` (deployed, verify_jwt off): ICS feed `?token=` + hourly external ICS import (cron `calendar-sync`). Cron `month-summary` → `/summary/:period`.

## Free layout (src/lib/freeform.tsx, src/components/FreeCanvas.tsx)
- DOM-level engine: every `.main .glass.panel` (not record cards in `.cards`) can be resized from its corner/right/bottom edge and hidden (prefs `boxes[route][title]`: `w`,`h`,`hide`; old `x`/`y` are ignored — no free offsets, they caused overlaps). Width inside a grid = column span (`--fx-span`, Home grid is 12 columns on desktop), elsewhere px; height = px. Boxes inside a sortable `.ed-item` size the wrapper; reorder with the dnd-kit grip. Any button/heading text renamed (`renames[original]`) or hidden (`hidden_ui`). Canvas items (note/link/label, `canvas[route]`) sit in a flow row under the page content (order = `y`), drag grip reorders, corner resizes. Right-click (long-press on touch) opens the context menu. Phones (≤760px, one column): only height is adjustable, stored separately as `mh`; desktop/tablet `w`/`h` are not applied there. Touch screens (`pointer: coarse`) get 40px edit buttons and larger handles.
- Layout prefs saves are queued in `usePrefsWriter` (`src/lib/prefsSync.ts`); profile refetches keep the local `ui_prefs` while a save is in flight (prevents snap-back jitter). No wiggle animation in edit mode.

## Properties & views (migration 0020, applied to the live DB)
- `property_defs` (custom fields per entity: task/artwork/opportunity/contact/project/idea) + `props jsonb` on those tables, keyed by def id; write single values via RPC `set_prop` (atomic merge). `saved_views` (table/board/calendar/gallery/list + config: filters, sorts, group_by, date_by, visible, hidden).
- Registry of built-in fields + hooks: `src/lib/props.ts`. UI: `src/components/db/` (Database.tsx, cells.tsx, dialogs.tsx = FieldSettings + RecordPeek with "Linked here" reverse relations, DbSwitch.tsx = Classic/Database toggle per page via `ui_prefs.view["db:<page>"]`).
- Page block type `view` (content `entity`, `view_id`) embeds a database view in any page (`/Database view`).
- Relation values live only in `props` (not copied to `entity_links`); `src/components/db/Incoming.tsx` reads them for page Backlinks and the project "Linked content" panel.
- Editor blocks (migration 0021, applied): `toggle` (content.collapsed; children = following blocks with larger indent, `>> ` shortcut, ⌘↵ toggles), `code` (``` shortcut, Enter = newline, ⌘↵ exits), `table` (content.cells/header), `synced` (content.ref → live edit of the source block), "New subpage" (creates `pages.parent_id` child). Select mode: "Sync copy" and "Move to…" another page. `pages.position` is an integer.
- Live rich text: text blocks are contenteditable (`src/components/editor/RichText.tsx`, `rich.ts`) but still STORE the same inline token string (`**b**`, `{c:#hex|..}`…) so the Turkish app and old pages keep working; nested formats are supported by the shared parser. Code blocks stay textareas. Top toolbar + insert menu + quick picks + editor settings: `toolbar.tsx` (prefs in `ui_prefs.editor`).

## Navigation & templates (migration 0022, applied to the live DB)
- Table `templates` (kind: page/journal/project/opportunity/idea/task/contact/artwork/event, free-text `category` = the user's own template type; page and journal templates show up in each other's pickers; task/contact/artwork/event store `content.fields`). Built-ins live in `src/lib/templates.ts` (code), user templates in the table; the journal default (`ui_prefs.default_templates.journal`) auto-fills new days. New template can be started from anywhere via `openNewTemplate()` (host in Shell).
- Engine: `src/lib/templates.ts` (capture*/apply*, `insertPageTree`), `src/lib/recordOps.ts` (duplicate, move, copy link). UI: `TemplateUI.tsx` (picker + save dialog), `RecordMenu.tsx` ("⋯ More": copy link, duplicate, move, favorite, save as template; used for pages, projects, opportunities, ideas, tasks, contacts, db RecordPeek), `SideTree.tsx` (sidebar page tree; open state in `ui_prefs.tree_open`), Settings → `settings/Templates.tsx`.

## Fixes (migration 0023, applied)
- 0023 revokes EXECUTE on SECURITY DEFINER helpers from anon (and from signed-in users except `add_enum_value`, which Personalize uses). Triggers/cron unaffected.
- Old Turkish URLs (`/gun/:date`, `/firsatlar/:id`, `/sosyal?icerik=`, `/ayarlar`, …) redirect via `src/lib/legacyRoutes.tsx` (catch-all route). The live `dispatcher` edge function is the Turkish one and still writes those URLs.
- Pages are lazy-loaded in `main.tsx` (Suspense in Shell around `<Outlet />`). Tag matching uses a dotless-i-safe lowercase (`low()` in TagPicker); `autoIcons.tsx` rules match English and Turkish labels.

## Language switch & menu groups
- UI is English. The small EN / TR switch in the top bar (and on the sign-in screen, `src/components/LangToggle.tsx`) translates the visible UI in place: `src/lib/i18n.ts` walks text nodes + `placeholder`/`title`/`aria-label` with the dictionary `src/lib/i18n-tr.ts` (exact trimmed English → Turkish, plus date / prefix / " · " patterns) and restores the original on EN. User content is skipped (`.blocks`, `.rt`, contenteditable, inputs, `.no-i18n`). Choice is per device (`localStorage su-lang`). **The user's own words are never translated, in either language**: `setUserData` (fed from the React Query cache in `src/lib/data.ts`, except system data `notifications`/`holidays`/`weather`) protects every content string (titles, names, notes, categories, collection names/descriptions, renamed labels). In EN mode only Turkish system notifications from the shared dispatcher are shown in English (`EN_FIX`).
- When you add English UI text, add its Turkish line to `src/lib/i18n-tr.ts`.
- Menu: default groups **Studio** (Gallery … Contacts) and **Settings** (Files, Templates `/templates`, Trash `/trash`, Preferences `/settings`) come from `DEFAULT_NAV_GROUPS` in `src/crystal/Nav.tsx` until the user edits menu groups (then `ui_prefs.layout.nav.groups`).

## Free placement & backgrounds
- Tablet & computer: in edit mode every box has a move handle (top right) + right/bottom/corner resize. First move switches the screen to free placement (`ui_prefs.free_layout["<route>|d"|"|t"]`: x/w = share of page width, y/h px). Boxes never overlap: `resolveFree` pushes boxes down to keep `ui_prefs.free_gap` (default 24 px, "Spacing" slider). Edges snap to neighbours (pink guides). "Tidy up" = `tidyFree`, "Automatic layout" removes the free map. Canvas notes/link buttons live inside `.main` and take part (`data-fx-key="cv:<id>"`). Phone: one column, reorder + height only.
- Layout keys use the English source text (`sourceText` from i18n) so TR mode keeps the same layout.
- Backgrounds: every one used is listed in Settings → Personalize → Background gallery (storage `files/<uid>/ui/bg-*` + `ui_prefs.bg_history`). The current background is cached on the device (Cache Storage `su-bg`) and shown at start-up by `bootBackground()`; `index.html` sets `.bg-pending` so the castle never flashes. Signed `look` URLs are not persisted.
- Speed: signed file links are batched (`createSignedUrls`) and kept 6 days on the device (`localStorage su:signed`, 7-day links) so images come from the browser cache; the artwork viewer shows the CDN's resized image (`displayUrl` in `src/lib/nft.ts`, ~60 KB) instead of the IPFS original, and preloads ±2 neighbours. Originals are still used for save / copy / share.
- Artwork viewer text sits on a near-opaque frosted pane (`.lb .lb-card` at the end of crystal.css) so it is always readable.
- NFT images are stored in this site: `public/nft/full/` (full resolution; files above 4K capped at 3840 px) and `public/nft/thumb/` (480 px), paths in `collections.json` (`lf`, `lt`), made by `scripts/fetch_nft_images.py` (re-run to add new artworks). `useNfts` swaps them in (`thumb`, `full`); the remote originals stay for Save original / share. The service worker keeps every viewed image on the device (cache-first `su-img-v1`, also storage images keyed without their token).

## Page turn, zoom, free layout v2, undo
- Page turn (`src/crystal/pageTurn.ts`): flat travelling paper curl (forward = right→left, back = left→right), one clone, 2D transform/opacity only (a segmented 3D leaf was rejected as ugly).
- Edit mode is calm: no animations/blur (`html.editing` rules at the end of crystal.css), WebGL frozen and redrawn only when a slab moves. Do not re-add page entrance animations on `.main > *`.
- Zoom never changes the look: no `html.zm` / CSS-glass fallback; the WebGL scene is not resized while pinch-zoomed.
- Free layout: stable box keys (`hero`, `ed:<id>`; old heading keys still read), resize from every edge/corner, auto-scroll while dragging, Alt = no snapping. The edit overlay lives inside `.free-wrap` (scrolls with the page).
- Edit mode undo/redo: `src/lib/undo.ts` (⌘/Ctrl+Z, ⇧⌘Z / Ctrl+Y, bar buttons).
