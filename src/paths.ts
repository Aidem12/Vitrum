// Which of Steam's pages a path is (no imports, so the tests read this file as it is).

/**
 * The library: its own page and its tabs and collections (not home, a game's page or Downloads), and Steam's
 * search page. Pressing the search field in the library goes to "/search/…" with the same field still focused:
 * hiding it there took the focus and the on-screen keyboard away.
 */
export function isLibrary(path: string): boolean {
  return path === "/library" || /^\/library\/(tab|collection|collections)(\/|$)/.test(path) || /^\/search(\/|$)/.test(path);
}
