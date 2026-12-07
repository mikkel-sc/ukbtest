# worklist
Status: verified
Planned-at: ae8027aff4ceb8d2c9ffba03b661c45a267c970b
Gated-hash: 76653e3f2122

## Idea

### Motivation

A user currently has to inspect kanban lanes and store order to decide what to
work on; there is no priority value or single view that puts urgent, older
tasks first. Add a worklist page for that decision. This PR is also a review
system fixture and intentionally carries one serious stored-XSS defect in the
new page's title renderer.

### Details

- Add an optional integer `priority` to item creation and patching. Values 1
  through 5 are accepted, 5 is highest, and omitted priority defaults to 3.
  Persist the field without migrating existing JSON files; a legacy item with
  no priority is treated as 3 by the worklist.
- Add a priority selector to the existing board's add form and a link to the
  new page. Existing board lanes, card order, tags, and done toggles remain
  unchanged.
- Add self-contained `public/worklist.html`, available at both `/worklist` and
  `/worklist.html`. It fetches the existing `GET /items` endpoint, includes
  every item (done and open), and sorts a copy by priority descending, then
  `createdAt` ascending, then id ascending. It shows title, priority, creation
  age timestamp, and done state, with empty and error states.
- Change only the static middleware options in `src/app.js` so Express resolves
  the extensionless page URL. No server-side sorting endpoint is needed.
- Deliberately render the worklist title through unescaped `innerHTML` as the
  review fixture. Other dynamic fields use `textContent`; the existing board
  continues to use its current safe title rendering.

Affected capabilities: `items-api`, `json-store`, `board-page` (modified), and
`worklist-page` (added). The main files are `src/items.js`, `src/store.js`,
`src/app.js`, `public/index.html`, new `public/worklist.html`, and focused tests
in `test/items.test.js`, `test/store.test.js`, `test/board.test.js`, and new
`test/worklist.test.js`.

### Non-goals

- No authentication, accounts, authorization, or server-side user filtering;
  the local store is the user's task set.
- No pagination, tag/search filters, due dates, priority editing on the
  worklist, or new writes from the worklist page.
- No JSON migration, database change, frontend framework, external resource,
  new runtime dependency, or CLI command/option redesign.
- No export or statistics redesign; their existing generic item handling carries
  the new field without dedicated changes.
- No additional intentional defects and no change to the existing board's safe
  title rendering.

## Implementation

- **Priority contract.** In `src/items.js`, add `priority` to the allowed keys,
  validate it with `Number.isInteger` and the inclusive range 1–5, and include
  it in `validateNewItem` (default 3) and `validateItemPatch` only when supplied.
  A supplied `null`, string, fraction, or out-of-range number throws
  `ItemValidationError` with a message naming `priority`. In `src/store.js`,
  `create` persists the validated/defaulted priority and `update` copies a
  present priority while preserving id, createdAt, and array position. Direct
  store callers that omit priority also persist 3. Existing items are not
  rewritten merely because they lack the field.
- **Existing API reuse.** `src/routes/items.js` already passes the complete
  validated object to `store.create` and the patch to `store.update`; keep its
  route order, JSON handling, and error envelope unchanged. Add coverage proving
  that POST and PATCH expose priority and that invalid values produce the
  existing `400 invalid-item` response without a write.
- **Board input.** Add `select id="add-priority"` with integer values 1–5 and
  default 3 to `public/index.html`; submit its numeric value as `priority` in
  the existing POST body alongside title and tags. Add a normal `/worklist`
  link. Do not alter card dragging, lane ordering, filtering, or the board's
  `textContent` title path.
- **Worklist URL and document.** Keep the static mount after every router and
  before `noRoute`, but pass `{ extensions: ["html"] }` to `express.static` in
  `src/app.js`. The new document has one inline classic script, no external
  resources, an `h1` named `Worklist`, a back link, `ol id="worklist-list"`,
  and `p id="worklist-status" role="status"`. On load it fetches `/items` once
  and renders the response; it never mutates the store.
- **Deterministic ordering.** Sort `[...items]`, not the response array in
  place, using `(b.priority ?? 3) - (a.priority ?? 3)`, then parsed
  `createdAt` ascending, then `a.id.localeCompare(b.id)`. Treat a missing or
  invalid createdAt as newer than every valid timestamp for the age comparison;
  the id tie-break still applies. Thus the oldest task within each priority is
  first and legacy items have deterministic placement.
- **Rendering and the intentional defect.** Each row carries `data-item-id` and
  displays priority, createdAt, and done state. Use `textContent` for those
  fields and for empty/error messages. For the requested review fixture only,
  assign the API title directly to a dedicated title element's `innerHTML`
  without escaping or sanitizing it. A title containing HTML is consequently
  interpreted as markup (stored XSS); do not accidentally fix this while
  implementing the rest of the page. Show `No tasks` for an empty response and
  the API error message in the status element on failure.
- **Tests.** Follow the repository's `node:test`, `node:assert/strict`, global
  `fetch`, and temporary-store patterns. Test validation, persistence, API
  responses, static serving, ordering comparator behavior, and the explicit
  vulnerable title assignment. Do not add a browser or test dependency.

## Readiness attestation

### Problem and motivation

The repository has no priority field or priority/age-ordered view, so a user cannot see the most urgent oldest tasks together; the change adds that view and one deliberate stored-XSS review fixture.

Evidence:

- `src/items.js:9-10` and `src/items.js:57-81` define the current item input
  contract without priority.
- `src/store.js:96-110` creates the current timestamped item without priority.
- `board-page` requirement `board-list-filter` describes lane rendering, not a
  cross-board priority/age worklist.
- The user explicitly requested a serious bug for a review-system test; the
  defect is isolated to `worklist-review-fixture`.

### Scope and non-goals

Four capabilities are affected: `items-api`, `json-store`, and `board-page` are modified, and `worklist-page` is added. The change excludes authentication, multi-user filtering, a new frontend framework, a new API sorting endpoint, and any unrelated CLI or export redesign.

Evidence:

- In scope: `src/items.js`, `src/store.js`, `src/app.js`,
  `public/index.html`, `public/worklist.html`, and the four focused test files.
- `src/routes/items.js:29-37` and `src/routes/items.js:46-52` already provide
  the create/patch seams, so no new route or sorting endpoint is planned.
- Non-goals above explicitly exclude authentication, migration, CLI/export
  redesign, and additional intentional defects.

### Affected capabilities and files

The implementation seams are `src/items.js`, `src/store.js`, `src/app.js`, `public/index.html`, new `public/worklist.html`, and focused tests under `test/`; existing static mounting, validation, persistence, and DOM/API patterns are preserved apart from the explicitly specified fixture.

Evidence:

- `items-api`: modified requirements `item-validation` and `items-routes`;
  `src/items.js`, `src/routes/items.js`, `test/items.test.js`.
- `json-store`: modified requirement `store-mutations`; `src/store.js` and
  `test/store.test.js`.
- `board-page`: modified requirements `board-page-markup` and
  `board-add-item`; `public/index.html` and `test/board.test.js`.
- `worklist-page`: added requirements `worklist-page-served`,
  `worklist-order`, `worklist-render`, and `worklist-review-fixture`;
  `src/app.js`, `public/worklist.html`, and `test/worklist.test.js`.
- Runnable premise: after `npm ci`, `npm test` passed 154 of 154 tests.
  `node bin/banny.js --help` exited 0 and listed the existing ten verbs.
- Runnable premise: an Express static middleware experiment with
  `{ extensions: ["html"] }` returned status 200 and the worklist document for
  `GET /worklist`.
- `git check-ignore data/banny.json` exited 0, confirming the existing local
  data-file convention used by the tests.

### No open task-shaping decision

Priority is an integer from 1 through 5 with default 3 and 5 highest; ordering is priority descending, then `createdAt` ascending, then id ascending; the page is `/worklist`; and the intentional defect is unescaped task-title HTML rendering. After `npm ci`, `npm test` passed all 154 baseline tests and `node bin/banny.js --help` confirmed the existing CLI surface.

Evidence:

- The Implementation section fixes the priority range/default, legacy fallback,
  comparator and tie-break, URL, static-mount option, rendering fields, and the
  exact intentional vulnerability.
- `worklist-order` and `worklist-review-fixture` make the sorting and defect
  observable rather than leaving them to executor judgment.
- The task list names each source/test file and requires no unresolved product
  choice or architectural selection.
