# Surreal Magical Journal 1 (Su's Journal · Notion Plus)

A fully customizable crystal journal (React 18, TypeScript, Vite, Supabase) with real-time WebGL glass refraction. It uses the same Supabase project as the original Turkish app, so data is shared.

Live: https://busrasuhaydar.github.io/su-journal-notion-plus/

## Features
- Notion-style databases for tasks, artworks, opportunities, contacts, projects and ideas: your own properties (select, multi-select, date, number, checkbox, link, relation), saved table / board / calendar / gallery / list views, filters, sorts, groups, two-way relations
- Live rich-text editor: formatting shows as you type, toolbar for block type, colors, lists and insert (no “/” needed), quick picks on empty lines, toggle / code / table / synced blocks, subpages, move blocks between pages, personal editor settings (font, size, spacing, width, toolbar buttons)
- Edit mode on every screen: reorder, hide, rename, change icons; menu groups, home cards and saved layouts
- Free layout: move and resize any box, rename or hide any label, canvas notes and link buttons, right-click create menu
- Block editor with columns, drawing and button blocks, `@date` reminders, PDF / Markdown export
- Tasks with custom recurrence, automations, calendar sync (ICS), import (Notion, Evernote, Markdown, CSV)
- Artworks, opportunities, application kit, month / year summary

## Navigation & templates (new)
- Sidebar page tree: nested pages (free pages and project pages), favorites, recently opened, a Templates section; each row has `+` (subpage) and `⋯ More`
- `⋯ More` on every page and record (pages, projects, opportunities, ideas, tasks, contacts, artworks, events): copy link, duplicate, move to…, favorite, save as template
- Your own templates for nine kinds: journal day, page, project, opportunity, idea, task, contact, artwork, event, each with your own free-text type (category). New template can be started from anywhere (sidebar, any “From template” picker, the add menu, Settings) and designed in the real editor
- Starred journal template fills every new journal day automatically
- Details: `docs/TEMPLATES.md` · changes: `docs/CHANGELOG.md`

## Development
- Dev: `npm run dev` (port 5176) · Check: `npx tsc -p tsconfig.json` · Build: `npm run build`
- Node: `export PATH="$HOME/.local/node/bin:$HOME/.local/bin:$PATH"`
- Project notes: `CLAUDE.md`

## Publishing a copy
`scripts/publish-surreal-journal1.sh` copies this project to `~/Desktop/Surreal Magical Journal1`, creates a new public repo on each GitHub account (`busrasuhaydar`, `justbusrasu`), pushes, and enables GitHub Pages. It needs the `gh` CLI signed in to both accounts.

Database: apply `supabase/migrations/0022_templates.sql` once (Supabase SQL editor) so your own templates can be saved. Built-in templates work without it.
