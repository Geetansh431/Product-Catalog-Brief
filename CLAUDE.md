# CLAUDE.md

Rules for working in this repo. Follow them for every task.

## Stack

- React 19 + TypeScript 7 (strict) + Vite 8
- oxlint for linting (type-aware), with custom rules in `lint/`
- Vitest + Testing Library (jsdom) for unit tests, Playwright for browser tests
- npm, Node.js 22.18+

## Commands

- `npm run dev`: start the app at http://localhost:5173
- `npm run verify`: type-check, lint and tests. **Run this after every change.**
- `npm run lint:fix`: auto-fix lint problems that can be fixed
- `npm test`: unit tests only (Vitest)
- `npm run test:e2e`: browser tests (Playwright). Run before calling a feature done.
- `/verify`: runs verify, test:e2e and build, and reports the results
- `code-reviewer` sub-agent: reviews the uncommitted diff against these rules. Use it before saying a feature is done.

## Folder layout

- `src/`: app code. Each component gets its own folder, with its tests inside:
  ```
  src/PayButton/
    PayButton.tsx
    UnitTests/PayButton.test.tsx
    E2E/PayButton.e2e.ts
  ```
- `src/hooks/`: custom hooks that hold state and behaviour (`useToggle.ts`). Components only render. Hooks are tested through the components that use them, not with `renderHook`.
- `src/helpers/`: plain functions with no React, one file per topic (`date.ts`), with tests in `src/helpers/UnitTests/`.
- Exception: `src/App.tsx` and `src/main.tsx` are the entry point. They stay in `src/`. `main.tsx` has no tests. `App` has one smoke test each in `src/UnitTests/App.test.tsx` and `src/E2E/App.e2e.ts`, checking that the app renders. Keep them passing; feature tests go in the feature's own folder.
- Exception: `src/testSetup.ts` is the Vitest setup file (jest-dom matchers, cleanup after each test).
- `lint/`: lint config (`rules.ts`), custom rules (`custom-rules/`) and their tests (`test/`)

## Code rules

Lint enforces most of these. Fix the code; never work around the rule.

- **Named exports only.** No `export default`, no `import * as`, no `export *`.
- **No barrel files.** Import from the file that defines the code, not an `index.ts` that re-exports it.
- **One component per file**, and the file is named after it: `PayButton.tsx` exports `PayButton`.
- **Constants with plain values are UPPER_SNAKE_CASE**: `const MAX_AMOUNT = 500`.
- **No `any`.** Use real types, or `unknown` and narrow it.
- **Handle errors.** No empty `catch`. Every promise is awaited or has a `.catch`.
- **Keep it simple.** Small functions, plain names, no clever code. Prefer string methods over regex.

## React

- Follow the hooks rules, and list every `useEffect` dependency.
- Keep state as local as possible. Lift it only when two components need it. Don't add a state library without asking.
- Give list items a stable `key`, not the array index.
- Never use `dangerouslySetInnerHTML`.

## Accessibility

- Use real elements: `<button>` for actions, `<a href>` for navigation. Not clickable `<div>`s.
- Every image has `alt`. Every input has a linked `<label>`.
- Everything must work with the keyboard alone.

## Testing

- Test behaviour a user can see, not implementation details.
- Cover the edge cases: empty, invalid and error states.
- Don't mock what you're testing. Mock only the network.

## How to work

1. Before coding: restate the task, list open questions, and write acceptance criteria.
2. Share a short plan and wait for approval.
3. Work in small steps. After each step run `npm run verify` and show the result.
4. When requirements change, update the plan and tests first, then the code.
5. Never commit or push. The developer reviews every diff and commits.
6. Don't add dependencies without asking.

## Definition of done

- `npm run verify` passes
- `npm run test:e2e` passes
- `npm run build` passes
- The feature was checked in the browser
- Tests cover the new behaviour, including edge cases
- No `any`, `@ts-ignore`, empty `catch` or lint-disable comments
- No lint rule or test was disabled, skipped or weakened to make things pass

## High Level Task

- Build a product catalog browser: a page that loads products from the API below and lets someone scroll through all of them comfortably.

- The catalog has 194 products served 12 at a time. Loading them all at once isn't an option — the browsing experience is the problem, not the markup.

- Any framework, any styling approach, any project structure. It does not need to be pixel-perfect. It does need to be functional, clear, responsive and accessible.

## Current task

### Decisions

1. Auto-load with an `IntersectionObserver` sentinel, plus a visible "Load more" `<button>` as a keyboard and screen-reader fallback. On error, that slot becomes "Retry".
2. Plain CSS, one file per component. No CSS framework.
3. E2E tests use Playwright route interception. The live API is checked by hand in the browser.
4. Request `select=title,price,thumbnail,rating,availabilityStatus` to trim the payload.
5. Stock is a text badge (In Stock, Low Stock, Out of Stock), not colour alone.
6. Skeleton cards show while the API is slow: 12 on first load, 4 while loading more.

### Acceptance criteria

- A1 First load requests `limit=12&skip=0&select=...` and renders 12 cards with image, title, price, rating and stock status.
- A2 Reaching the bottom fetches the next page. Items append, with no duplicates and no concurrent duplicate request.
- A3 Loading stops after the 194th item (the last page has 2). An "all loaded" message shows and no further requests are made.
- A4 While the API is slow, skeleton cards (same grid and card size, so no layout jump) show on first load (12) and while loading more (4). Skeletons are `aria-hidden`; a `role="status"` text announces the loading. They are replaced by real cards on success and removed on error.
- A5 An error (HTTP 500 or network failure) shows a message and a Retry button. Retry re-requests the same page and keeps loaded items.
- A6 An empty first page shows an empty state, not an error.
- A7 The layout is a responsive grid. No horizontal scroll at 375px. Looks right at 1280px.
- A8 Every image has `alt` (the product title). The rating has a text alternative.
- A9 All controls work with the keyboard alone and have a visible focus style.
- A10 A polite live region announces the loaded count, errors and completion. The list has `aria-busy` while loading.
- A11 At least one unit test fails if the paging logic breaks (checked by deliberately breaking the skip maths).
- A12 Behaviour is verified in a real browser: 375px and 1280px, `delay=1500`, a forced error, scrolling to item 194.
- A13 `npm run verify`, `npm run test:e2e` and `npm run build` pass. No `any`, `@ts-ignore`, empty `catch` or lint-disable comments.

### Out of scope

- Search, category filter and sort (the API supports them, but they aren't asked for).
- Product detail page, cart, checkout, auth.
- Routing, a state library, a CSS framework or any new dependency.
- Virtualised or windowed rendering (194 light cards is fine; revisit only if scrolling is janky).
- Persisting scroll position or loaded pages across reloads.
- Server-side rendering, i18n, and currencies other than USD.
- Calling the live API from automated tests (E2E uses route mocking; the live API is checked by hand).

## The API

Base URL — https://dummyjson.com

Endpoint	What it does
- GET /products?limit=12&skip=0	One page of products. Response carries total, skip, limit.
&select=title,price,thumbnail,rating,availabilityStatus	Trims the payload to just the fields you want. The full product object is large. Add category, stock or any other field as needed.
&sortBy=price&order=asc	Server-side sort. order is asc or desc.
- GET /products/category-list	Array of 24 category slugs.
- GET /products/category/smartphones?limit=12&skip=0	Products in one category. Paginates the same way.
- GET /products/search?q=phone&limit=12&skip=0	Full-text search. Also paginated.
&delay=1500	Testing aid. Adds latency in ms, so you can actually see and verify your loading state.
- GET /http/500	Testing aid. Returns a real 500, so you can verify your error state and retry path.
Response shape

{
  "products": [
    {
      "id": 1,
      "title": "Essence Mascara Lash Princess",
      "price": 9.99,
      "rating": 2.56,
      "stock": 99,
      "availabilityStatus": "In Stock",
      "category": "beauty",
      "thumbnail": "https://cdn.dummyjson.com/product-images/beauty/essence-mascara-lash-princess/thumbnail.webp"
    }
  ],
  "total": 194,
  "skip": 0,
  "limit": 12
}
availabilityStatus is one of In Stock, Low Stock, Out of Stock — 4 products are out of stock, 14 are low.
Requesting past the end returns an empty products array, not an error.
CORS is open — fetch from localhost works with no proxy and no key.