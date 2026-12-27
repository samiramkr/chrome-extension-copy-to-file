import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { createTargetDocUpdater } from "../src/utils/document-storage.ts";

const originalChrome = globalThis.chrome;

afterEach(() => {
  globalThis.chrome = originalChrome;
});

test("concurrent destination changes retain both recent documents", async () => {
  let releaseFirstRead;
  const firstRead = new Promise((resolve) => { releaseFirstRead = resolve; });
  let reads = 0;
  let state = { recentDocs: [] };
  globalThis.chrome = {
    storage: {
      sync: {
        get: async () => {
          reads += 1;
          const snapshot = { recentDocs: [...state.recentDocs] };
          if (reads === 1) await firstRead;
          return snapshot;
        },
        set: async (value) => { state = { ...state, ...value }; },
      },
    },
  };

  const update = createTargetDocUpdater();
  const first = update({ docId: "first", title: "First" });
  const second = update({ docId: "second", title: "Second" });
  await Promise.resolve();
  releaseFirstRead();
  await Promise.all([first, second]);

  assert.equal(state.targetDocId, "second");
  assert.deepEqual(state.recentDocs.map((doc) => doc.docId), ["second", "first"]);
});
