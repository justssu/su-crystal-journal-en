# SU'rreal Magical Journal · Su22

A customizable crystal journal (React 18, TypeScript, Vite, Supabase) with live WebGL glass and paint. Website, Mac app with desktop tools, iPhone app with widgets, all from this folder.

## Features
- Journal with drawing, voice notes, tags, memories of earlier years
- Tasks with repeats, reminders and automations; calendar with ICS sync; projects, ideas, contacts, artworks, opportunities, application kit, month and year summary
- Block editor: columns, toggles, code, tables, synced blocks, subpages, page history, PDF / Markdown export
- Your own fields and table / board / calendar / gallery / list views
- Templates for nine kinds of records (`docs/TEMPLATES.md`)
- Edit mode on every screen: move, resize, hide, rename, saved layouts
- English and Turkish, works offline, import from Notion, Evernote, Markdown and CSV

## Development
| What | Command |
|---|---|
| Dev server (http://localhost:5206) | `npm run dev` |
| Type check | `npm run typecheck` |
| Unit tests | `npm test` |
| Browser tests | `npm run test:e2e` |
| Website build | `npm run build` |
| Mac app | `mac/build.sh --kur` |
| iPhone app | `npm run ios:sync`, then Xcode `ios/App/App.xcodeproj` |

Project notes: `CLAUDE.md`. How the glass is painted: `docs/PAINTING_RULES.md`.
