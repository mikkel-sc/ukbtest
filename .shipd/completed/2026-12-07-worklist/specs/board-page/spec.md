## MODIFIED Requirements

### Requirement: Board page markup
id: board-page-markup
base: a7bd3e41a68e

`public/index.html` SHALL be a single self-contained HTML document holding an
add form `id="add-form"` with inputs `id="add-title"` and `id="add-tags"`, a
priority selector `id="add-priority"` with integer values 1 through 5 and
default 3, a tag filter `id="tag-filter"`, an add-column form
`id="column-add-form"` with input `id="column-add-name"`, an item list
`id="item-list"`, a link to `/worklist`, and a status element `id="status"`
with `role="status"`. It SHALL hold exactly one inline classic `<script>` with
no `src`, which SHALL compile as a script, SHALL call the API with `fetch` at
`/items`, `/tags`, and `/columns`, and SHALL NOT use `innerHTML`. The page
SHALL load no external resource.

#### Scenario: Fixed ids and one inline script
- **WHEN** a test fetches `GET /` and reads the body
- **THEN** it finds each of the nine ids, exactly one `<script>` tag, no
  `src=` attribute, no `http://` or `https://`, no `innerHTML`, and a link to
  `/worklist`

#### Scenario: Script compiles and names its API calls
- **WHEN** a test extracts the inline script and calls `new vm.Script(src)`
- **THEN** no error is thrown, and the source contains `fetch`, `/items`,
  `/tags`, `/columns`, `?tag=`, `POST`, and `PATCH`

### Requirement: Board adds an item
id: board-add-item
base: f543785ee739

When the user submits the add form, the page SHALL send `POST /items` with
JSON `{"title": <title input>, "tags": <tags>, "priority": <numeric selector
value>}`, where tags are the tags input split on commas, each piece trimmed
and empty pieces dropped. On `201` it SHALL clear the form and `#status` and
refresh the list and filter. If the API answers an error, then the page SHALL
show the error's `message` in `#status` and keep the inputs.

#### Scenario: Add with tags
- **WHEN** the user enters title `eggs`, tags ` shop, ,food `, selects priority
  `5`, and submits
- **THEN** the request body is
  `{"title":"eggs","tags":["shop","food"],"priority":5}`, the list shows
  `eggs` with tags `shop` and `food`, and the form is empty with priority back
  at its default

#### Scenario: Invalid tag shows the server's message
- **WHEN** the user enters title `eggs` and tags `Bad Tag` and submits
- **THEN** `#status` shows the `invalid-item` message from the API and the
  inputs still hold `eggs` and `Bad Tag`
