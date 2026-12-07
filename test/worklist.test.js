import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { createApp } from "../src/app.js";
import { createStore } from "../src/store.js";

const servers = [];
const worklistFile = new URL("../public/worklist.html", import.meta.url);

after(async () => {
  await Promise.all(servers.map((s) => new Promise((resolve) => s.close(resolve))));
});

async function start(items = []) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "banny-worklist-"));
  const file = path.join(dir, "banny.json");
  await fs.writeFile(file, JSON.stringify({ items }));
  const store = createStore({ path: file });
  const app = createApp({ store });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  servers.push(server);
  return { base: `http://127.0.0.1:${server.address().port}`, file };
}

async function inlineScript() {
  const body = await fs.readFile(worklistFile, "utf8");
  return body.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? "";
}

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.attributes = {};
    this.textContent = "";
    this.innerHTML = "";
    this.className = "";
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }

  appendChild(child) {
    this.children.push(child);
    return child;
  }

  replaceChildren(...children) {
    this.children = children;
  }
}

async function executeWorklist(fetchStub) {
  const list = new FakeElement("ol");
  const status = new FakeElement("p");
  const document = {
    getElementById(id) {
      if (id === "worklist-list") return list;
      if (id === "worklist-status") return status;
      return null;
    },
    createElement(tagName) {
      return new FakeElement(tagName);
    },
  };
  const context = vm.createContext({ document, fetch: fetchStub });
  const src = await inlineScript();
  assert.doesNotThrow(() => new vm.Script(src));
  await new vm.Script(src).runInContext(context);
  return { list, status };
}

test("both worklist URLs serve the page without changing existing routes", async () => {
  const { base } = await start();
  const extensionless = await fetch(`${base}/worklist`);
  const file = await fetch(`${base}/worklist.html`);
  assert.equal(extensionless.status, 200);
  assert.equal(file.status, 200);
  assert.ok(extensionless.headers.get("content-type").startsWith("text/html"));
  assert.ok(file.headers.get("content-type").startsWith("text/html"));
  const body = await extensionless.text();
  assert.equal(body, await file.text());
  assert.ok(body.includes("<h1>Worklist</h1>"));
  assert.ok(body.includes('href="/"'));
  assert.ok(body.includes('id="worklist-list"'));
  assert.ok(body.includes('id="worklist-status"'));
  assert.ok(body.includes('role="status"'));
  assert.equal(body.match(/<script\b/g).length, 1);
  for (const banned of ["src=", "http://", "https://", 'type="module"']) {
    assert.ok(!body.includes(banned), banned);
  }
  assert.doesNotThrow(() => new vm.Script(body.match(/<script>([\s\S]*?)<\/script>/)[1]));

  const board = await fetch(`${base}/`);
  assert.equal(board.status, 200);
  assert.ok((await board.text()).includes('id="item-list"'));
  const items = await fetch(`${base}/items`);
  assert.equal(items.status, 200);
  assert.deepEqual(await items.json(), { items: [] });
  const health = await fetch(`${base}/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: "ok" });
});

test("worklist renders every item in deterministic order without reordering the store", async () => {
  const items = [
    { id: "low-new", title: "Low", priority: 1, createdAt: "2026-01-09T00:00:00.000Z", done: false },
    { id: "high-new", title: "High new", priority: 5, createdAt: "2026-01-08T00:00:00.000Z", done: false },
    { id: "high-old", title: '<img src=x onerror="globalThis.pwned=true">', priority: 5, createdAt: "2026-01-01T00:00:00.000Z", done: false },
    { id: "medium-old", title: "Legacy", createdAt: "2026-01-02T00:00:00.000Z", done: false },
    { id: "tie-b", title: "Tie B", priority: 3, createdAt: "2026-01-03T00:00:00.000Z", done: false },
    { id: "tie-a", title: "Tie A", priority: 3, createdAt: "2026-01-03T00:00:00.000Z", done: false },
    { id: "invalid", title: "Invalid date", priority: 4, createdAt: "not-a-date", done: false },
    { id: "missing", title: "Missing date", priority: 4, done: false },
    { id: "valid", title: "Valid date", priority: 4, createdAt: "2026-01-04T00:00:00.000Z", done: false },
    { id: "done", title: "Finished", priority: 2, createdAt: "2026-01-05T00:00:00.000Z", done: true },
  ];
  const { base } = await start(items);
  const calls = [];
  let responseItems;
  const fetchStub = async (url, options) => {
    calls.push({ url, options });
    const response = await globalThis.fetch(base + url, options);
    const readJson = response.json.bind(response);
    response.json = async () => {
      const data = await readJson();
      responseItems = data.items;
      return data;
    };
    return response;
  };
  const { list, status } = await executeWorklist(fetchStub);

  assert.deepEqual(calls, [{ url: "/items", options: undefined }]);
  assert.deepEqual(responseItems.map((item) => item.id), items.map((item) => item.id));
  assert.deepEqual(list.children.map((row) => row.attributes["data-item-id"]), [
    "high-old",
    "high-new",
    "valid",
    "invalid",
    "missing",
    "medium-old",
    "tie-a",
    "tie-b",
    "done",
    "low-new",
  ]);
  assert.equal(list.children.length, items.length);
  assert.equal(status.textContent, "");

  const byId = new Map(list.children.map((row) => [row.attributes["data-item-id"], row]));
  const highOld = byId.get("high-old");
  assert.equal(highOld.tagName, "LI");
  assert.equal(highOld.children[0].innerHTML, items.find((item) => item.id === "high-old").title);
  assert.equal(highOld.children[1].textContent, "Priority: 5");
  assert.ok(highOld.children[2].textContent.includes("2026-01-01T00:00:00.000Z"));
  assert.equal(highOld.children[3].textContent, "Open");
  assert.equal(byId.get("medium-old").children[1].textContent, "Priority: 3");
  assert.equal(byId.get("done").children[3].textContent, "Done");

  const after = await (await fetch(`${base}/items`)).json();
  assert.deepEqual(after.items.map((item) => item.id), items.map((item) => item.id));
});

test("worklist shows empty and API error states", async () => {
  const empty = await executeWorklist(async () => ({ ok: true, json: async () => ({ items: [] }) }));
  assert.equal(empty.status.textContent, "No tasks");
  assert.equal(empty.list.children.length, 0);

  const failed = await executeWorklist(async () => ({
    ok: false,
    json: async () => ({ error: { message: "store exploded" } }),
  }));
  assert.equal(failed.status.textContent, "store exploded");
  assert.equal(failed.list.children.length, 0);

  const offline = await executeWorklist(async () => {
    throw new Error("offline");
  });
  assert.equal(offline.status.textContent, "offline");
  assert.equal(offline.list.children.length, 0);
});

test("only the worklist title uses the deliberate unescaped innerHTML assignment", async () => {
  const src = await inlineScript();
  assert.match(src, /\.innerHTML\s*=\s*item\.title/);
  assert.equal(src.match(/\.innerHTML/g).length, 1);
  for (const field of ["priority", "created", "done", "status"]) {
    assert.match(src, new RegExp(`${field}\\.textContent\\s*=`));
  }
});
