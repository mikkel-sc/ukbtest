## MODIFIED Requirements

### Requirement: Mutations with ids and timestamps
id: store-mutations
base: 66b6475e7527

`create({ title, done, tags, columnId, priority })` SHALL append an item
`{id, title, done, tags, columnId, priority, createdAt, updatedAt}` whose `id`
is `crypto.randomUUID()`, whose `priority` is the supplied value or `3` when
omitted, and whose timestamps are the same ISO-8601 string, and SHALL resolve
to it. `update(id, patch)` SHALL copy only the `title`, `done`, `tags`,
`columnId`, and `priority` keys present in `patch`, SHALL set `updatedAt` to
the current ISO-8601 time, SHALL leave `id` and `createdAt` unchanged, and
SHALL resolve to the updated item, or to `null` when no item has that id.
`remove(id)` SHALL delete the item and resolve to `true`, or resolve to `false`
when no item has that id. The store SHALL NOT validate field values;
`src/items.js` owns validation. Existing data files whose items lack priority
SHALL remain readable without a migration or a read-time rewrite.

#### Scenario: Create assigns id and timestamps
- **WHEN** `create({ title: "a", done: false, tags: [], priority: 5 })` is called
- **THEN** the result has a UUID `id`, `priority: 5`, `createdAt` equal to
  `updatedAt`, both parse as ISO-8601 dates, and the data file holds that item

#### Scenario: Create defaults priority
- **WHEN** `create({ title: "a", done: false, tags: [] })` is called
- **THEN** the result and the data file hold `priority: 3`

#### Scenario: Update ignores id and createdAt
- **WHEN** `update(id, { priority: 1, id: "x", createdAt: "y" })` is called on
  an existing item
- **THEN** the result has `priority: 1`, the original `id` and `createdAt`, and
  a `updatedAt` no earlier than `createdAt`

#### Scenario: Unknown id on mutation
- **WHEN** `update("no-such-id", { priority: 1 })` and `remove("no-such-id")`
  are called
- **THEN** they resolve to `null` and `false` and the data file is unchanged

#### Scenario: Legacy item needs no migration
- **WHEN** an existing data file contains an item with no `priority` and the
  store lists it
- **THEN** the item is returned as stored and the file is not rewritten
