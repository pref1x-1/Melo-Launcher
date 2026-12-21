const rootReads = new Set([
  "userPreferences",
  "searchHistory",
  "downloadSourcesSinceValue",
]);
const sublevelReads = new Set(["games", "themes", "downloadSources"]);
const sublevelWrites = new Set(["games", "themes"]);
const giftKey = /^cloudGiftModalSuppressed:[a-zA-Z0-9_.:-]{1,256}$/;

export function assertRendererRecord(
  mode: "read" | "write" | "delete",
  key: unknown,
  sublevel: unknown,
  encoding: unknown = "json"
) {
  if (
    typeof key !== "string" ||
    key.length === 0 ||
    key.length > 1024 ||
    /\p{Cc}/u.test(key) ||
    (encoding !== "utf8" && encoding !== "json")
  ) {
    throw new Error("Invalid renderer database request");
  }

  if (sublevel === null || sublevel === undefined) {
    const allowed =
      mode === "read"
        ? rootReads.has(key) || giftKey.test(key)
        : key === "searchHistory";
    if (allowed) return;
  } else if (typeof sublevel === "string") {
    const allowed = mode === "read" ? sublevelReads : sublevelWrites;
    if (allowed.has(sublevel) && (mode !== "delete" || sublevel === "themes"))
      return;
  }

  throw new Error("Renderer database access denied");
}

export function assertRendererSublevel(sublevel: unknown, clear = false) {
  if (
    typeof sublevel !== "string" ||
    (clear ? sublevel !== "themes" : !sublevelReads.has(sublevel))
  ) {
    throw new Error("Renderer database access denied");
  }
}
