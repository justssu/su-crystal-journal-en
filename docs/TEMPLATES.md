# Templates, navigation and record actions

## Template kinds
| Kind | Creates | Where to use |
|---|---|---|
| Journal day | A journal page with prompts, to-dos, notes | Daily Plan → Start from a template. Star one to fill every new day |
| Page | Blocks, headings, to-dos, images, subpages | Sidebar `+`, Pages → New, From template inside a page, project pages. Page and journal templates appear in each other's pickers |
| Project | Project plus starter pages and tasks | My Projects → From template |
| Opportunity | Required documents and preparation tasks (scheduled back from the deadline) | Opportunities → New → Enter manually → From a template |
| Idea | Title, category, body | Ideas → From template |
| Task | Priority, category, details, repeat rule | Tasks → From template |
| Contact | Category, organization, notes, expected reply | Contacts → From template |
| Artwork | Technique, dimensions, edition, status, price | Artworks → From template |
| Event | Type, location, duration, description | Calendar → From template |

Each template can have a **type** (free text you choose, e.g. “Client brief”). Pickers and Settings group by it.

## Making a template
- From anything that exists: `⋯ More → Save as template` (choose “Replace” to update one)
- From scratch, from anywhere: sidebar Templates `+`, the “New template” button in every picker, the add (+) menu, or Settings → Templates. Pages and journal days open in the real editor with a “Designing a template” bar; other kinds use a form
- Manage (rename, icon, type, delete, copy built-ins): Settings → Templates

## Navigation and record actions
- Sidebar page tree (open state is stored in `ui_prefs.tree_open`), favorites, recents
- `⋯ More`: copy link, duplicate (pages with subpages, projects with pages and open tasks, opportunities with dates, ideas, tasks, contacts, artworks, events), move, favorite, save as template

## Code map
`src/lib/templates.ts` (capture/apply, built-ins, hooks) · `src/lib/recordOps.ts` · `src/components/TemplateUI.tsx` · `RecordMenu.tsx` · `SideTree.tsx` · `src/pages/settings/Templates.tsx`

## Database
`supabase/migrations/0022_templates.sql` creates the `templates` table (RLS by `owner_id`, soft delete, realtime). It must be applied once; until then only built-in templates work.
