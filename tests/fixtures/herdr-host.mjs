export const host = {};
export const props = () => ({ path: "/project/readme.md", on: "remote" });
export const readTextFile = (path, { on }) => {
  host.reads.push([path, on]);
  return host.read();
};
export const shared = key => host.state.get(key);
export const setShared = (key, value) => host.state.set(key, value);
export const focused = () => ({ tab: host.tab });
export const run = (name, args) => host.commands.push([name, args]);
export const exec = async () => ({ code: 0 });
export const nextCommand = () => new Promise(() => {});
export const theme = () => ({});
export class View {}

export const EditorState = { new: ({ value }) => {
  let change, range = { start: 0, end: 0 };
  return {
    value: () => value,
    set_value(text) { value = text; change?.({}, host.cx); },
    selected_range: () => range,
    set_selected_range(next) { range = next; },
    on(event, fn) { if (event === "change") change = fn; },
    release() {}, focus() {},
  };
} };

function unused() { throw new Error("Unexpected host call"); }
export { unused as div, unused as image, unused as h_flex, unused as v_flex,
  unused as Editor, unused as TextView, unused as notify, unused as settings,
  unused as home, unused as appHome, unused as openOverlay, unused as closeOverlay, unused as writeTextFile };
