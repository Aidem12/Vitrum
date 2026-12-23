import assert from "node:assert/strict";
import test from "node:test";

// Load the built plugin with a simulated Decky and Steam. Nothing is drawn: only loading and unloading.
const globals = new Map();
const calls = [];

const api = {
  _version: 2,
  callable: (name) => (...args) => { calls.push([name, ...args]); return Promise.resolve(null); },
  addEventListener: (_, fn) => fn,
  removeEventListener: () => undefined,
  toaster: { toast: () => undefined },
  routerHook: {
    addRoute: () => undefined,
    removeRoute: () => undefined,
    addGlobalComponent: (name, component) => globals.set(name, component),
    removeGlobalComponent: (name) => globals.delete(name),
  },
};
globalThis.window = {
  __DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit: { connect: () => api },
};
globalThis.SP_REACT = { Component: class {} };
globalThis.SP_REACTDOM = {};
globalThis.SP_JSX = { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }), Fragment: "f" };
globalThis.DFL = {
  staticClasses: { Title: "Title" },
  findSP: () => null,
  classMap: [],
  getGamepadNavigationTrees: () => [],
};

const { default: load } = await import("../dist/index.js");

test("adds the top bar and the menus, and removes them again", async () => {
  const plugin = load();
  assert.equal(plugin.name, "Vitrum");
  assert.ok(globals.has("VitrumTopBar"));
  assert.ok(globals.has("VitrumMenus"));
  assert.ok(globals.has("VitrumPages"));
  assert.ok(globals.has("VitrumToasts"));
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.deepEqual(calls[0], ["get_settings"]);
  plugin.onDismount();
  assert.equal(globals.size, 0);
});

test("one step failing on the way out does not leave the others behind", () => {
  const plugin = load();
  const remove = api.routerHook.removeGlobalComponent;
  const quiet = console.error;
  console.error = () => undefined;
  api.routerHook.removeGlobalComponent = (name) => {
    if (name === "VitrumTopBar") throw new Error("Decky changed");
    remove(name);
  };
  try { plugin.onDismount(); } finally { api.routerHook.removeGlobalComponent = remove; console.error = quiet; }
  assert.deepEqual([...globals.keys()], ["VitrumTopBar"]);
  globals.clear();
});
