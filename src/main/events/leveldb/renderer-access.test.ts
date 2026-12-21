import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assertRendererRecord,
  assertRendererSublevel,
} from "./renderer-access.ts";

test("keeps account and service credentials out of generic database IPC", () => {
  for (const key of [
    "auth",
    "rpcPassword",
    "retroachievements-emulator-account",
    "\0games",
  ]) {
    assert.throws(() => assertRendererRecord("read", key, null));
    assert.throws(() => assertRendererRecord("write", key, null));
  }
  assert.throws(() => assertRendererRecord("read", "x", "private-store"));
  assert.throws(() =>
    assertRendererRecord("read", "userPreferences", null, "buffer")
  );
  assert.throws(() => assertRendererSublevel("games", true));
});

test("preserves renderer data used by preferences, history, games and themes", () => {
  assert.doesNotThrow(() =>
    assertRendererRecord("read", "userPreferences", null)
  );
  assert.doesNotThrow(() =>
    assertRendererRecord("read", "downloadSourcesSinceValue", null, "utf8")
  );
  assert.doesNotThrow(() =>
    assertRendererRecord("read", "cloudGiftModalSuppressed:123", null)
  );
  assert.doesNotThrow(() =>
    assertRendererRecord("write", "searchHistory", null)
  );
  assert.doesNotThrow(() =>
    assertRendererRecord("delete", "searchHistory", null)
  );
  assert.doesNotThrow(() =>
    assertRendererRecord("write", "steam:123", "games")
  );
  assert.doesNotThrow(() =>
    assertRendererRecord("delete", "theme-42", "themes")
  );
  assert.doesNotThrow(() => assertRendererSublevel("themes", true));
  assert.doesNotThrow(() => assertRendererSublevel("downloadSources"));
});
