import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  createDoc,
  extractDocId,
  getDocInfo,
  validateDocAccess,
} from "../src/utils/google-docs.ts";
import { getEditableDriveDoc } from "../src/utils/google-drive.ts";
import { openGooglePicker, parsePickerResponse } from "../src/utils/google-picker.ts";

const originalFetch = globalThis.fetch;
const originalChrome = globalThis.chrome;

afterEach(() => {
  globalThis.fetch = originalFetch;
  globalThis.chrome = originalChrome;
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

test("checks selected document type and edit permission", async () => {
  globalThis.fetch = async (url, options) => {
    const requestUrl = new URL(url);
    assert.equal(requestUrl.origin, "https://www.googleapis.com");
    assert.equal(requestUrl.pathname, "/drive/v3/files/shared-id");
    assert.equal(requestUrl.searchParams.get("fields"), "id,name,mimeType,capabilities(canEdit)");
    assert.equal(options.headers.Authorization, "Bearer test-token");
    return Response.json({
      id: "shared-id",
      name: "Shared document",
      mimeType: "application/vnd.google-apps.document",
      capabilities: { canEdit: true },
    });
  };

  assert.deepEqual(await getEditableDriveDoc("test-token", "shared-id"), {
    docId: "shared-id",
    title: "Shared document",
  });

  globalThis.fetch = async () => Response.json({
    id: "shared-id", name: "Read-only", mimeType: "application/vnd.google-apps.document",
    capabilities: { canEdit: false },
  });
  await assert.rejects(getEditableDriveDoc("test-token", "shared-id"), /edit access/);

  globalThis.fetch = async () => new Response(null, { status: 403 });
  await assert.rejects(getEditableDriveDoc("test-token", "shared-id"), /same Google account/);

  globalThis.fetch = async () => new Response(null, { status: 500 });
  await assert.rejects(getEditableDriveDoc("test-token", "shared-id"), /HTTP 500/);
});

test("validates the Picker redirect, state, and exactly one document", () => {
  const redirect = "https://extension.chromiumapp.org/";
  const valid = `${redirect}?state=state-123&code=code&picked_file_ids=document-123`;
  assert.equal(parsePickerResponse(valid, redirect, "state-123"), "document-123");
  assert.throws(() => parsePickerResponse(valid, redirect, "wrong"), /invalid response/);
  assert.throws(() => parsePickerResponse(valid.replace("extension.", "other."), redirect, "state-123"), /invalid response/);
  assert.throws(() => parsePickerResponse(`${redirect}?state=state-123&error=access_denied`, redirect, "state-123"), /cancelled or access was denied/);
  assert.throws(() => parsePickerResponse(valid.replace("document-123", "first,second"), redirect, "state-123"), /one selected document/);
  assert.throws(() => parsePickerResponse(`${redirect}?state=state-123&picked_file_ids=document-123`, redirect, "state-123"), /one selected document/);
});

test("opens Google Picker with per-file scope, state and PKCE", async () => {
  const redirect = "https://extension.chromiumapp.org/";
  globalThis.chrome = {
    identity: {
      getRedirectURL: () => redirect,
      launchWebAuthFlow: async ({ url, interactive }) => {
        assert.equal(interactive, true);
        const request = new URL(url);
        assert.equal(request.origin, "https://accounts.google.com");
        assert.equal(request.searchParams.get("scope"), "https://www.googleapis.com/auth/drive.file");
        assert.equal(request.searchParams.get("trigger_onepick"), "true");
        assert.equal(request.searchParams.get("code_challenge_method"), "S256");
        assert.match(request.searchParams.get("code_challenge"), /^[a-zA-Z0-9_-]{43}$/);
        assert.equal(request.searchParams.get("redirect_uri"), redirect);
        return `${redirect}?state=${request.searchParams.get("state")}&code=unused&picked_file_ids=document-123`;
      },
    },
  };
  assert.equal(await openGooglePicker("client.apps.googleusercontent.com"), "document-123");
  await assert.rejects(openGooglePicker(""), /not configured/);
});
test("validates access without exposing fetch errors", async () => {
  globalThis.fetch = async () => Response.json({ documentId: "document-123" });
  assert.equal(await validateDocAccess("test-token", "document-123"), true);

  globalThis.fetch = async () => new Response(null, { status: 403 });
  assert.equal(await validateDocAccess("test-token", "document-123"), false);
});

test("reports narrow-scope access and authorization failures clearly", async () => {
  globalThis.fetch = async () =>
    Response.json({ error: { message: "Forbidden" } }, { status: 403 });
  await assert.rejects(
    getDocInfo("test-token", "document-123"),
    /selected or created by this extension/,
  );

  globalThis.fetch = async () =>
    Response.json({ error: { message: "Unauthorized" } }, { status: 401 });
  await assert.rejects(
    getDocInfo("test-token", "document-123"),
    /Sign out and sign in again/,
  );
});
