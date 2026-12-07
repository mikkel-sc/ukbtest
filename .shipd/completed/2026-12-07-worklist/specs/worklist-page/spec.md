## ADDED Requirements

### Requirement: Worklist page served
id: worklist-page-served

`createApp` SHALL serve the self-contained `public/worklist.html` document at
both `GET /worklist` and `GET /worklist.html`, with status `200` and a
`Content-Type` starting `text/html`, through the existing static mount after
all routers and before `noRoute`. The document SHALL contain an `h1` whose
text is `Worklist`, a link back to `/`, an ordered list `id="worklist-list"`,
and a status element `id="worklist-status"` with `role="status"`. It SHALL
have exactly one inline classic script, no external resource, and no new
runtime dependency.

#### Scenario: Extensionless and file URLs serve the page
- **WHEN** a client sends `GET /worklist` and `GET /worklist.html` to an app
  built by `createApp` over a temp store
- **THEN** both answer `200` with HTML containing `id="worklist-list"` and the
  same document body

#### Scenario: Existing API and board routes remain available
- **WHEN** a client sends `GET /`, `GET /items`, and `GET /health` to the same
  app
- **THEN** they retain their existing successful response contracts

### Requirement: Worklist priority and age ordering
id: worklist-order

On load, the worklist SHALL fetch `GET /items` with no filter and SHALL render
every returned item, including done items, in a copied array sorted by
priority descending, then `createdAt` ascending, then item id ascending. A
missing priority SHALL be treated as `3`; priority `5` is highest and priority
`1` is lowest. A missing or unparseable `createdAt` SHALL sort after every
valid timestamp for the age comparison. The worklist SHALL NOT write the sorted
array back to the store or change the board's card order.

#### Scenario: Highest priority and oldest first
- **WHEN** the store contains `low-new` with priority 1 and the newest timestamp,
  `high-new` with priority 5 and a newer timestamp, `high-old` with priority 5
  and an older timestamp, and `medium-old` with no priority and an older timestamp
- **THEN** the rendered order is `high-old`, `high-new`, `medium-old`, `low-new`

#### Scenario: Equal priority and age are deterministic
- **WHEN** two items have the same priority and createdAt but different ids
- **THEN** the item with the lexicographically smaller id appears first

#### Scenario: Worklist does not reorder the board
- **WHEN** the store's items arrive in an order different from worklist order
  and the page renders them
- **THEN** a subsequent `GET /items` still returns the original store order

### Requirement: Worklist rendering and errors
id: worklist-render

Each worklist row SHALL be an `li` with `data-item-id` and SHALL show the
item's title, numeric priority, createdAt timestamp, and done state. Priority,
createdAt, done state, and status text SHALL be assigned with `textContent`.
An empty result SHALL show `No tasks`; a failed fetch or non-OK response SHALL
show the server's error message or a request-failure message in
`#worklist-status`. The page SHALL make no mutation request.

#### Scenario: Rows expose task details
- **WHEN** the API returns an open item and a done item
- **THEN** each appears with its id, title, priority, createdAt, and distinct
  done state in the ordered list

#### Scenario: Empty and failed loads are explained
- **WHEN** the API returns no items, and separately when it returns an error
- **THEN** the first view shows `No tasks` and the second shows the error in
  `#worklist-status`

### Requirement: Deliberate stored-XSS review fixture
id: worklist-review-fixture

For this review-system test change only, the worklist SHALL assign the
API-provided task title directly to its title element's `innerHTML` without
escaping or sanitizing it. This is an intentional stored-cross-site-scripting
defect: a title containing HTML SHALL be parsed as markup rather than rendered
as literal text. The defect SHALL be confined to the new worklist title
renderer; the existing board SHALL retain its `textContent` title rendering.

#### Scenario: Task title is interpreted as HTML
- **WHEN** an item title contains an HTML element with an event-handler
  attribute and the worklist renders that item
- **THEN** the title element's `innerHTML` contains the unescaped title and the
  browser parses the supplied element instead of displaying the source literally

#### Scenario: Fixture is visible to source review
- **WHEN** a reviewer inspects the inline worklist script
- **THEN** the title assignment uses `innerHTML` directly with the item title,
  while the other dynamic fields continue to use `textContent`
