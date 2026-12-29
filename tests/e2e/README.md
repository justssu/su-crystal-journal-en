# Tests

```bash
npm test          # unit tests (Vitest, ~1 s)
npm run test:e2e  # end-to-end tests in Chrome, desktop 1440px + phone 375px (Playwright)
npm run test:all  # type-check + both
```

Signed-in tests need a **separate test account** (never your real one):

1. Sign up in the app with a second address (e.g. a Gmail `+test` alias) and confirm the email.
2. Create `.env.e2e` in the project folder (it is git-ignored):

```
E2E_EMAIL=...
E2E_PASSWORD=...
```

The tests add a task and a page, delete them, and leave them in that account's trash.
Report after a failed run: `npx playwright show-report`.
