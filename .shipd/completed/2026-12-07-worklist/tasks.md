## 1. Priority validation and persistence

- [x] 1.1 [req: item-validation] In `test/items.test.js`, extend the default
      validator expectation with `priority: 3`; add accepted boundary values 1
      and 5, a patch preserving only `{ priority }`, and rejection of 0, 6,
      fractions, strings, null, and unknown fields. Add HTTP coverage that POST
      and PATCH return the supplied priority and invalid priority answers `400`
      `invalid-item` without changing `GET /items`. Run `npm test` and observe
      the new assertions fail before implementation.
- [x] 1.2 [req: store-mutations] In `test/store.test.js`, update the expected
      created-item keys with `priority`, test direct-create default 3 and
      explicit priority 5, test update changes priority while preserving id and
      createdAt, and test a hand-written legacy item without priority is listed
      without rewriting the file. Run the focused store tests and observe the
      new assertions fail before implementation.
- [x] 1.3 [req: item-validation] In `src/items.js`, add `priority` to `KEYS`,
      implement integer/range validation with an `ItemValidationError` message
      naming priority, return default 3 from `validateNewItem`, and copy a
      present priority from `validateItemPatch`; preserve every existing field
      rule and `validateItemMove` behavior.
- [x] 1.4 [req: store-mutations] In `src/store.js`, accept and persist priority
      in `create` with default 3, and include priority among the fields copied
      by `update`; do not normalize or rewrite legacy records during `refresh`.
      Keep the existing queue, atomic commit, timestamps, and array positions.

## 2. Board priority input

- [x] 2.1 [req: board-page-markup, board-add-item] In `test/board.test.js`, add
      assertions for `add-priority`, its 1–5 options and default 3, and the
      `/worklist` link; extend the inline-script checks to require priority in
      the add request while retaining the single-script, no-`innerHTML`, and
      compilation assertions. Run the focused board tests and observe the new
      assertions fail before implementation.
- [x] 2.2 [req: board-page-markup, board-add-item] In `public/index.html`, add
      the labelled priority selector with values 1–5 and default 3, add a
      `/worklist` link, and submit `priority: Number($("add-priority").value)`
      in the existing POST body. Preserve the existing tag parsing, form reset,
      error handling, safe card title rendering, and all column/card behavior.

## 3. Worklist page and review fixture

- [x] 3.1 [req: worklist-page-served, worklist-order, worklist-render, worklist-review-fixture]
      Create `test/worklist.test.js` using the existing temp-store/app-on-port-0
      pattern. Cover both page URLs and unchanged `/`, `/items`, and `/health`;
      assert the required ids, one inline script, no external resources, and
      script compilation. Exercise the extracted script with a small fake DOM
      and fetch stub (or an equivalent dependency-free harness) to verify
      priority-descending/createdAt-ascending/id-ascending order, legacy
      priority fallback, all-item rendering, empty/error states, and unchanged
      store order. Assert the deliberate title `innerHTML` assignment is
      present and unescaped while other fields use `textContent`. Run the
      focused test and observe it fail before implementation.
- [x] 3.2 [req: worklist-page-served] In `src/app.js`, change only the existing
      `express.static(publicDir)` call to pass `{ extensions: ["html"] }`, keeping
      it after every area router and before `noRoute`.
- [x] 3.3 [req: worklist-order, worklist-render, worklist-review-fixture] Create
      `public/worklist.html` with the specified heading, navigation, ordered
      list, status element, inline styles, and one classic script. Fetch
      `/items`, sort a copy with the exact priority/age/id comparator, render
      every item with `data-item-id` and its details, handle empty/error states,
      and make no writes. Deliberately assign `item.title` directly to the
      title element's `innerHTML` without escaping or sanitizing; use
      `textContent` for the other dynamic values.

## 4. Verification

- [x] 4.1 [req: *] Run `npm test` and confirm all existing and new tests pass.
      Run `git diff --check`; then start the app with `BANNY_DATA` pointing to
      a temporary file and a free `PORT`, create items with different priority
      values, and curl `/worklist`, `/worklist.html`, and `/items` to confirm
      the page serves and the read-only view leaves store order unchanged.
      Stop the server and remove no repository fixtures or user data.
