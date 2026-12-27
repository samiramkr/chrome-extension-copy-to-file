import type { DocInfo } from "@/types";

const DOCS_API_BASE = "https://docs.googleapis.com/v1/documents";

/**
 * Get the title and metadata of a Google Doc.
 */
export async function getDocInfo(
  token: string,
  docId: string
): Promise<DocInfo> {
  const response = await fetch(`${DOCS_API_BASE}/${docId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    throw await googleDocsError(response, "fetch");
  }

  const doc = await response.json();
  return { title: doc.title, docId: doc.documentId };
}

/**
 * Create a new Google Doc with a given title.
 */
export async function createDoc(
  token: string,
  title: string
): Promise<DocInfo> {
  const response = await fetch(DOCS_API_BASE, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ title }),
  });

  if (!response.ok) {
    throw await googleDocsError(response, "create");
  }

  const doc = await response.json();
  return { title: doc.title, docId: doc.documentId };
}

/**
 * Validate that a document ID is accessible.
 */
export async function validateDocAccess(
  token: string,
  docId: string
): Promise<boolean> {
  try {
    await getDocInfo(token, docId);
    return true;
  } catch {
    return false;
  }
}

/**
 * Extract a Google Doc ID from a URL or return the ID as-is.
 */
export function extractDocId(input: string): string | null {
  if (!input) return null;

  const trimmed = input.trim();

  // Try to extract from Google Docs URL
  const urlPattern = /\/document\/d\/([a-zA-Z0-9_-]+)/;
  const match = trimmed.match(urlPattern);
  if (match) return match[1];

  // If it looks like a plain doc ID
  if (/^[a-zA-Z0-9_-]+$/.test(trimmed)) return trimmed;

  return null;
}

export async function googleDocsError(
  response: Response,
  operation: "fetch" | "create" | "update"
): Promise<Error> {
  let apiMessage = "";
  try {
    const error = await response.json();
    apiMessage = error.error?.message || "";
  } catch {
    // Keep the status-based message when the response has no JSON body.
  }

  if (response.status === 401) {
    return new Error(
      "Google authorization expired. Sign out and sign in again."
    );
  }
  if (response.status === 403) {
    return new Error(
      "Access denied. The document must be selected or created by this extension, and you must have edit access."
    );
  }
  if (response.status === 404) {
    return new Error(
      "Document not found or access was not granted to this document."
    );
  }

  return new Error(
    apiMessage ||
      (operation === "create"
        ? "Failed to create document"
        : operation === "update"
          ? "Google Docs API error"
          : "Failed to fetch document info")
  );
}
