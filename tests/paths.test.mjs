import assert from "node:assert/strict";
import test from "node:test";
import { isLibrary } from "../src/paths.ts";

test("the search field stays where it can be used: the library and the search it opens", () => {
  for (const path of ["/library", "/library/tab/AllGames", "/library/collection/favorite", "/search", "/search/tab/All"])
    assert.equal(isLibrary(path), true, path);
});

test("and nowhere else", () => {
  for (const path of ["/library/home", "/library/app/620", "/library/downloads", "/settings", "/steamweb", "/apprunning", "/searching", ""])
    assert.equal(isLibrary(path), false, path);
});
