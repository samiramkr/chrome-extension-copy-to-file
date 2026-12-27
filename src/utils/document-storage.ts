import type { RecentDoc, SyncStorage } from "@/types";

export function createTargetDocUpdater(): (doc: RecentDoc) => Promise<void> {
  let queue = Promise.resolve();

  return (doc) => {
    const update = queue.then(async () => {
      const { recentDocs = [] } = await chrome.storage.sync.get<SyncStorage>(["recentDocs"]);
      await chrome.storage.sync.set({
        targetDocId: doc.docId,
        targetDocTitle: doc.title,
        recentDocs: [
          doc,
          ...recentDocs.filter((recent) => recent.docId !== doc.docId),
        ].slice(0, 5),
      });
    });
    queue = update.catch((error: unknown) => {
      console.error("Could not save document destination:", error);
    });
    return update;
  };
}
