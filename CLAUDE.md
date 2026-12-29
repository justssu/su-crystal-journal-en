# SU'rreal Magical Journal · Su22

Crystal journal in English with a Turkish switch: React 18 + TypeScript + Vite, TanStack Query, Supabase project `tjouaydmwmokbuomyyub`, live WebGL glass and paint in `src/su19/`. The same code makes the website, the Mac app with desktop tools, and the iPhone app with widgets.

## FIXED RULE (owner, 27 Dec 2026)
No box, button, line, field or word may ever touch or overlap another one, at any screen size, at any time. After every visible change run the layout check below at all widths; every line it reports is a bug to fix before the work is done.

## Token economy (MANDATORY)
- Do only what was asked, with few tool calls and short replies. No extra checks, agents or screenshots that change nothing.
- One task per chat: when it is done, tell the user to start a NEW chat.
- Grep exact lines, do not re-read files. Never open `public/collections.json`, `public/nft/`, `package-lock.json`, `node_modules/`, `ios/build/`, `mac/build/`, `dist/`; never dump long files or logs.
- Edit in one batched script per round, type-check once. Screenshots only for a visible result, scale 0.5.
- Reply in Turkish, short: what changed, what is unverified.

## Commands
- Dev: launch config `su21-5206` (http://localhost:5206), Mac tools `su21-mac-5207` (needs 5206 running). No hot swap: reload the page.
- Check: `npx tsc -p tsconfig.json`; unit tests `npm test`; browser tests `npm run test:e2e` (port 5195; signed-in ones need `.env.e2e`).
- Layout check after any layout change (dev, about 35 s, every page and one of each kind of record): `import('/tests/audit/layout-audit.js?N').then(m => m.tara())` at 320, 375, 768, 853, 1024, 1160, 1440 and 1570 wide; `son` must be empty. It checks boxes, not looks: also look at one picture.
- Dev is the owner's real account: before typing or clicking anything that saves, run `(await import('/tests/audit/yazmaz.js')).kur()` in the page after every load (nothing is written to the server); `kagitBak()` in the same file opens every mode and window of the journal's paper and lists what touches.
- Install only from this folder: `~/Desktop/Su22` is the owner's backup copy, never build from it or touch it.
- Mac app: `mac/build.sh --kur` → `/Applications/SU'rreal.app`.
- iPhone: `npm run ios:sync`, then Xcode project `ios/App/App.xcodeproj` (targets App, SuWidget). Real phone: free Apple account (7 days), `-destination generic/platform=iOS -allowProvisioningUpdates`, a fresh `-derivedDataPath`, then `xcrun devicectl device install app`.
- The simulator iPhone 17 (990F…) is signed in to the owner's real account: test on another one.
- Dev signs in by itself with `.env.development.local` (git-ignored, filled in by the owner, real account). Never write the password yourself.

## Git
- **Su22 (the folder is still called Su21) has no repo of its own. Do not push.** All remotes are older versions, and `main` still tracks `journal13`: a plain `git push` would go to the wrong repo.
- When asked to publish: two `gh` accounts, `gh auth switch -u busrasuhaydar` first. GitHub Pages through `.github/workflows/deploy.yml`; the Vite base comes from the repo name.
- `.env` is committed and holds only the Supabase URL and anon key. Never add secrets.

## Owner's rules for looks (do not undo)
- Always a crystal notebook with chrome rings. Glass is clear and bends the picture; no milky or blurred faces, no rainbow edges, no lines or coloured light on the page.
- Nothing overlaps, touches a glass rim, sticks out or is cut, at any screen size, hints in fields included. No needless gaps.
- Words are readable everywhere: near-black ink on light, light on dark, small words at least 14px. New words need a light colour under `html.gece` (black ground).
- No black specks on chrome, nothing blurred, ever. The liquid and the lights never stop while they can be seen.
- One Prizma palette at a time dresses the app (`palet.ts`, clock-driven, same in app, Mac tools and widgets). Never a fixed accent colour in CSS: use `--p1..6`, `--pi1..5` (dark inks), `--pl1..5` (light), `--accent`, `--accent-ink`. Neighbouring boxes wear different voices; never one hue over the whole screen, never the whole band round one small box.
- Buttons have three kinds (`materials.ts`): painted `boya` = the main thing and what is chosen; chrome `krom` = round tools that begin something (talk, record, draw, search, "+", every microphone); clear glass `cam` = what finishes, closes, deletes or stands second. Every button has an icon; icon-only buttons need an `aria-label` (shown by `Tips.tsx`).
- Today is always the ball of living colours with a white number (`data-g="dial"` + `bugun-top`).
- Her castle window is her own drawing (`public/crystal/pencere.webp`): never redraw it.
- Home To-dos: no "clear completed", no "move to today", no bin or eye in the rows. No minutes and no "one-minute" name in task lists. The box is "Tasks" / "Görevler".
- No black and no flat ground anywhere (owner, 29 Dec 2026): every box, menu, window and tint is glass, chrome and running colours (`--cam-ku`, `--krom-ku`). `(await import('/tests/audit/duz.js')).tara()` lists flat grounds; it must be empty.
- No guessed time for a task, ever: minutes and hours only where she typed them herself.
- The journal: the box with talk, photo and stickers stands right under the tools. Chosen words get a bubble (kind, look, colour, copy); the mouse pulled over several lines chooses them; stickers are pulled and resized in Write too; an empty free text goes by itself.
- Rejected: a keyboard made of widget buttons, Siri / Shortcuts, round widgets, disabled page scrolling, looping animations on boxes.

## Code rules
- Every UI text is English in the code and has its Turkish line in `src/lib/i18n-tr.ts` (prefixes and patterns in `i18n.ts`). The user's own words are never translated (`setUserData`, `.no-i18n`); `data-ui` marks app words that always are.
- `i18n-tr.ts` is loaded only for Turkish: import it only from `i18n.ts` and the iPhone-only `phoneWidget.tsx`. Pages are lazy in `main.tsx`: never import from a page into Home or the Shell, put shared parts in `src/components/`.
- Never define a component inside another component: it is new on every render and everything in it is built again. Write a small function that returns JSX, or move it out.
- Do not `export` what only its own file uses: then the type check finds dead code.
- CSS: `src/styles/layout.css` = structure (low layer), `src/su19/su19.css` = looks and always wins, `src/mac/mac.css` = tools. Change the existing rule instead of adding an override at the end. Font sizes are `calc(Npx * var(--ts, 1))`.
- Screen size = `eni()` / `boyu()` (`src/lib/ekran.ts`), never `innerWidth` / `innerHeight`.
- Data: single-record principle, soft delete (`deleted_at`) with `useRemove()` + Undo, RLS by `owner_id`, `memory_entries` append-only. Trash keeps items until the user deletes them: never run `0012_history_trash_purge.sql`.
- Existing DB rows keep Turkish values. Old Turkish URLs redirect in `legacyRoutes.tsx`; the live `dispatcher` function is the Turkish one and still writes them.

## Painting (`src/su19/`)
Read `docs/PAINTING_RULES.md` before touching `engine.ts`, `glsl.ts`, `uclu.ts`, `isci.ts`, `zemin.ts` or `Cam.swift`.
- The painter runs in its own thread (`cizici.worker.ts`), one painter for all canvases. Never read back from or wait for WebGL on the page.
- Start: the curtain `#perde` (`index.html` + `perde.ts`) shows the notebook as last painted (`localStorage` `su:perde`, no words in it) and lifts only when notebook and boxes are painted (`perdeBak()` in `engine.ts`). The bare black page must never be seen (owner, 27 Dec 2026).
- After changing `prizma.ts`: `node scripts/widget_palet.mjs`. After `prizma.ts` or `zemin.ts`: make `ios/App/Widget/sivi.png` anew in dev with `suSivi(256)`. After `Cam.swift`: raise `cizer` in `Canli.swift`.
- Dev helpers: `suPalet(i)` holds a palette, `suPalet(null)` lets go, `suStat.neden` says why something is painted.
- `.cb-scroll` ends above the page's foot (34px, phone 25px), which belongs to the curl. Words ending in "…" get a halo of 2px at most.
- `Dialog` (`components/ui.tsx`) and `Sheet` (`Nav.tsx`) are portals in `#root`; the head stays, the content scrolls in `.cr-ic > .cr-ic-in`.
- Headings are filled with a gradient, so `src/su19/jsx/` (own JSX runtime) wraps their emojis; add a new painted class to `basMi()` in `emoji.ts`.
- Page turn: `turn.ts`, gesture in `PageCorners.tsx`, sub-pages in `<TurnRegion>`.

## Where things are
- `src/lib/`: `data.ts` (queries, writes, realtime), `offline.ts` (IndexedDB cache + write queue), `freeform.tsx` + `layout.tsx` + `undo.ts` (edit mode), `props.ts` (custom fields, views), `templates.ts` + `recordOps.ts`, `rrule.ts` (same rules in the DB: `rrule_next`, `complete_task`), `dateParse.ts` / `whenText.ts` (typed dates, TR + EN), `memories.ts`, `telemetry.ts`.
- Writing (journal, pages, day): one tool head `.alet` / `.eb`; the journal has three modes, Write / Draw / Move (`Desk` in `pages/Journal.tsx`). `serbest.ts` = free places on the paper (`content.at`, thousandths of its width; on a narrow paper the box goes between the lines), `geriAl.ts` = undo / redo, `Acilir.tsx` = every window that opens from a tool, `src/lib/yazi.ts` = unsaved words kept (`useTaslak`), title from the first line. No tool may be lost: rare ones go into Aa, "+" or "…".
- Ideas: the star is `ideas.props.star`; the box on top shows only starred notes, which stay in the list too.
- `src/components/editor/` = block editor. Text is stored as inline tokens (`**b**`, `{c:#hex|..}`, `[[page:id|Title]]`): keep the format, old pages and the Turkish app use it. Journal = `pages.journal_day`, free pages = `project_id is null`.
- `Ekler.tsx` = pictures and recordings of any editor (`useEkler`), `KayanYazi.tsx` = note text that scrolls inside its card.
- `src/components/db/` = table / board / calendar / gallery / list views.
- `src/su19/`: pages in `pages/`, voice in `konus.tsx` + `dinle.ts` (speech to text) and `ses/` (recordings), `Eser.tsx` (artwork of the day), `SanatPencere.tsx` + `pencereCam.ts` (window).
- `src/mac/` = desktop tools, `mac/Sources/App.swift` = their shell. CSS `:hover` sleeps there: use `suEgim` / `ustune`.
- Preferences live in `profiles.ui_prefs`; layout keys are `s19:<route>` and use the English source text.
- NFT images: `public/nft/{full,thumb}`, made by `scripts/fetch_nft_images.py`. The built-in collections belong to the original artist: new accounts get none (`useNftEnabled`).
- Migrations 0001–0026 are applied (except the purge). Deployed from this project: `backup`, `calendar-sync`, `delete-account`; the other functions are shared with the Turkish app and not deployed from here.
- Not set up: `RESEND_API_KEY` (e-mail, see `docs/EMAIL_NOTIFICATIONS.md`), `GOOGLE_DRIVE_CLIENT_ID` / `_SECRET` (Drive backup), keys for Sentry / PostHog. Telemetry never sends e-mails, titles or text.

- `KayanListe.tsx` = every list that scrolls inside a box of Home: it brings its own glass layer. Never put glass rows into a bare `overflow: auto` box, the glass lags behind the words and trembles (29 Dec 2026).
- What opens near the phone's keyboard asks `altKenar()` (`ekran.ts`) how far down the screen can be seen; the tools for chosen words lie right above the keyboard (`Acilir` with `rihtim`). Whatever hides with the keyboard has to be measured again afterwards (`hot()` in `klavye.ts`).
- `TimeGrid.tsx`: an hour grows until every box has room for its words; boxes never lie on each other.

## Edit mode
- Three modes per screen and device class (`ui_prefs.layout_mode`): `grid`, `snap` (anywhere, no overlap), `raw` = "Free" (overlap allowed, the only exception). It shows exactly what view mode shows. A size the user chose is exact; the content scrolls inside.
- Touch: one pink dot in the box corner resizes, ✥ moves; page scrolling always works.

## Phone and widgets
- Phone (`html.pbook`, ≤760px): Tasks is always the plain list. Sideways swipe turns sections, the sheet follows the finger.
- Widgets: `SuWidget.swift` (views), `Canli.swift` (timelines), `Cam.swift` (glass), `IslerYuz.swift` (tasks), `Kup.swift` (cubes). Limits: under 30 MB of memory, timeline under about 8 MB, one picture under about 1.07 million dots, or iOS leaves the widget grey or black.
- No running timer as a mask (it flickers): lights glide between two moments with iOS's own movement. The simulator shows no widget movement: judge motion on the phone.
- Tasks outside the journal: `ios/App/Ortak/Isler.swift` (compiled into app AND widget): a file queue in the app group, sent by `devral` in `phoneWidget.tsx`. The key lives about an hour; never refresh the session from the widget, it would sign the journal out.
- Task order: newest written first (`enYeni`); a ticked task stays crossed out for 24 h (`yeniBitti`, in Swift `IsDepo.dursun`). Date words follow the same rule in `whenText.ts` and `IsDepo.ayir`: change both.
