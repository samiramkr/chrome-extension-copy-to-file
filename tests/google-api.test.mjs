import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  createDoc,
  extractDocId,
  getDocInfo,
  validateDocAccess,
} from "../src/utils/google-docs.ts";
import { fetchRecentDriveDocs } from "../src/utils/google-drive.ts";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("extracts a document ID from a URL or plain ID", () => {
  assert.equal(
    extractDocId(" https://docs.google.com/document/d/document-123/edit "),
    "document-123",
  );
  assert.equal(extractDocId("plain_document-123"), "plain_document-123");
  assert.equal(extractDocId("not a document ID"), null);
});

test("gets a document using the supplied bearer token", async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://docs.googleapis.com/v1/documents/document-123");
    assert.equal(options.headers.Authorization, "Bearer test-token");
    return Response.json({ documentId: "document-123", title: "Snippets" });
  };

  assert.deepEqual(await getDocInfo("test-token", "document-123"), {
    docId: "document-123",
    title: "Snippets",
  });
});

test("creates a document with the requested title", async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://docs.googleapis.com/v1/documents");
    assert.equal(options.method, "POST");
    assert.equal(options.headers.Authorization, "Bearer test-token");
    assert.deepEqual(JSON.parse(options.body), { title: "Snippets" });
    return Response.json({ documentId: "created-id", title: "Snippets" });
  };

  assert.deepEqual(await createDoc("test-token", "Snippets"), {
    docId: "created-id",
    title: "Snippets",
  });
});

test("maps recent Drive documents and reports failed requests", async () => {
  globalThis.fetch = async (url, options) => {
    const requestUrl = new URL(url);
    assert.equal(requestUrl.origin, "https://www.googleapis.com");
    assert.equal(requestUrl.pathname, "/drive/v3/files");
    assert.equal(
      requestUrl.searchParams.get("q"),
      "mimeType='application/vnd.google-apps.document' and trashed=false",
    );
    assert.equal(options.headers.Authorization, "Bearer test-token");
    return Response.json({
      files: [{ id: "shared-id", name: "Shared document" }],
    });
  };

  assert.deepEqual(await fetchRecentDriveDocs("test-token"), [
    { docId: "shared-id", title: "Shared document" },
  ]);

  globalThis.fetch = async () => new Response(null, { status: 500 });
  await assert.rejects(fetchRecentDriveDocs("test-token"), /Failed to fetch docs/);
});

test("validates access without exposing fetch errors", async () => {
  globalThis.fetch = async () => Response.json({ documentId: "document-123" });
  assert.equal(await validateDocAccess("test-token", "document-123"), true);

  globalThis.fetch = async () => new Response(null, { status: 403 });
  assert.equal(await validateDocAccess("test-token", "document-123"), false);
});
