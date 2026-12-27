const DRIVE_FILE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const DOC_MIME_TYPE = "application/vnd.google-apps.document";

function randomString(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return base64url(bytes);
}

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

export function parsePickerResponse(
  response: string,
  redirectUri: string,
  state: string
): string {
  const url = new URL(response);
  const expected = new URL(redirectUri);
  if (
    url.origin !== expected.origin ||
    url.pathname !== expected.pathname ||
    url.searchParams.get("state") !== state
  ) {
    throw new Error("Google Picker returned an invalid response. Please try again.");
  }
  if (url.searchParams.has("error")) {
    throw new Error("Google Picker was cancelled or access was denied.");
  }
  const ids = url.searchParams.get("picked_file_ids");
  if (
    !url.searchParams.get("code") ||
    !ids ||
    !/^[a-zA-Z0-9_-]+$/.test(ids)
  ) {
    throw new Error("Google Picker did not return one selected document.");
  }
  return ids;
}

export async function openGooglePicker(clientId: string): Promise<string> {
  if (!clientId.endsWith(".apps.googleusercontent.com")) {
    throw new Error("Google Picker is not configured for this build.");
  }

  const redirectUri = chrome.identity.getRedirectURL();
  const state = randomString();
  const verifier = randomString();
  const challenge = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier)
  );
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: DRIVE_FILE_SCOPE,
    prompt: "consent",
    trigger_onepick: "true",
    mimetypes: DOC_MIME_TYPE,
    state,
    code_challenge: base64url(new Uint8Array(challenge)),
    code_challenge_method: "S256",
  }).toString();

  const response = await chrome.identity.launchWebAuthFlow({
    url: url.toString(),
    interactive: true,
  });
  if (!response) {
    throw new Error("Google Picker closed without selecting a document.");
  }
  return parsePickerResponse(response, redirectUri, state);
}
