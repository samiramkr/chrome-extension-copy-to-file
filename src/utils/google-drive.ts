import type { DocInfo } from "@/types";

export async function getEditableDriveDoc(
  token: string,
  docId: string
): Promise<DocInfo> {
  const url = new URL(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(docId)}`
  );
  url.search = new URLSearchParams({
    fields: "id,name,mimeType,capabilities(canEdit)",
    supportsAllDrives: "true",
  }).toString();
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (response.status === 401) {
    throw new Error("Google authorization expired. Sign out and sign in again.");
  }
  if (response.status === 403 || response.status === 404) {
    throw new Error(
      "Cannot access this document. Select it with Google Picker using the same Google account you used to sign in, and ensure you have edit access."
    );
  }
  if (!response.ok) {
    throw new Error(`Could not check document access (HTTP ${response.status}).`);
  }

  const file: {
    id?: string;
    name?: string;
    mimeType?: string;
    capabilities?: { canEdit?: boolean };
  } = await response.json();
  if (file.id !== docId || file.mimeType !== "application/vnd.google-apps.document") {
    throw new Error("Please select a Google Doc.");
  }
  if (!file.capabilities?.canEdit) {
    throw new Error("You need edit access to save to this document.");
  }
  if (!file.name) {
    throw new Error("Google did not return a document title.");
  }
  return { docId: file.id, title: file.name };
}
