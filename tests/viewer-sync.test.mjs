import { test } from "node:test";
import assert from "node:assert/strict";
import { setImmediate as settle } from "node:timers/promises";
import Viewer from "../mods/file-viewer/main.js";
import { host } from "./fixtures/herdr-host.mjs";

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

async function open() {
  const cx = {
    spawn: fn => fn(cx), notify() {},
    timer: { every(ms, fn) { host.tick = () => fn(cx); return { cancel() {} }; } },
  };
  Object.assign(host, { cx, reads: [], commands: [], state: new Map(), tab: "viewer-tab", read: () => "original" });
  const viewer = new Viewer();
  viewer.init({}, cx);
  await settle();
  assert.equal(viewer.original, "original");
  return viewer;
}

test("the timer refreshes raw, rendered and clean editable text on the source machine", async () => {
  const v = await open();
  for (const mode of ["raw", "render", "edit"]) {
    if (mode === "edit") v.startEdit(v.text, host.cx);
    else v.setMode(mode, host.cx);
    const editor = mode === "edit" ? v.editCode : v.code;
    editor.set_selected_range({ start: 1, end: 3 });
    host.read = () => mode + " changed";
    host.tick();
    await settle();
    assert.equal(v.mode, mode);
    assert.equal(v.original, host.read());
    assert.equal(editor.value(), host.read());
    assert.deepEqual(editor.selected_range(), { start: 1, end: 3 });
    assert.ok(!v.dirty);
  }
  assert.ok(host.reads.every(([path, on]) => path === "/project/readme.md" && on === "remote"));
});

test("typing during a read preserves the draft and base until disk matches the draft", async () => {
  const v = await open();
  v.startEdit(v.text, host.cx);
  const read = deferred();
  host.read = () => read.promise;
  const pending = v.pollText(host.cx);
  v.editCode.set_value("my edits");
  read.resolve("someone else's edits");
  await pending;
  assert.equal(v.original, "original");
  assert.equal(v.editCode.value(), "my edits");
  assert.equal(v.banner?.kind, "conflict");
  assert.equal(v.dirty, true);
  host.read = () => "my edits";
  await v.pollText(host.cx);
  assert.equal(v.original, "my edits");
  assert.ok(!v.banner);
  assert.ok(!v.dirty);
});

test("a stale read cannot undo a save and typing during the write stays dirty", async () => {
  const v = await open();
  v.startEdit(v.text, host.cx);
  v.editCode.set_value("sending");
  const read = deferred(), write = deferred();
  host.read = () => read.promise;
  const pendingRead = v.pollText(host.cx);
  v.write = () => write.promise;
  const pendingSave = v.save(host.cx);
  v.editCode.set_value("still typing");
  write.resolve();
  await pendingSave;
  read.resolve("original");
  await pendingRead;
  assert.equal(v.original, "sending");
  assert.equal(v.editCode.value(), "still typing");
  assert.equal(v.dirty, true);
  assert.ok(!v.banner);
});

test("closing the viewer during save-and-close leaves the next tab open", async () => {
  const v = await open();
  v.startEdit(v.text, host.cx);
  v.editCode.set_value("pending save");
  const write = deferred();
  v.write = () => write.promise;
  v.command("close-save", host.cx);
  v.close();
  host.tab = "next-tab";
  write.resolve();
  await settle();
  assert.ok(!host.commands.some(([command]) => command === "tab.close"));
});

test("missing files and transient read failures recover on the next poll", async () => {
  const v = await open();
  host.read = () => null;
  await v.pollText(host.cx);
  assert.equal(v.banner?.kind, "gone");
  host.read = () => { throw new Error("offline"); };
  await v.pollText(host.cx);
  assert.equal(v.text, "original");
  host.read = () => "recreated";
  await v.pollText(host.cx);
  assert.equal(v.code.value(), "recreated");
  assert.ok(!v.banner);
});
