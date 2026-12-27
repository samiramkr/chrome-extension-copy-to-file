# Save to Google Docs

Save selected text from web pages to a Google Doc, with an optional source link, timestamp, and tag. Use the floating selection toolbar, the right-click menu, or a keyboard shortcut; manage your destination, options, and recent saves in the extension popup.

![Selection toolbar with Save, edit, and translate actions](docs/images/selection-toolbar.png)

## Requirements

- Google Chrome and a Google account with access to an editable Google Doc.
- Node.js and npm to build the extension.
- A Google Cloud project with Chrome extension and web OAuth clients configured for your build. Both clients must belong to the same project.

## Install for development

1. Clone the repository and install dependencies:

   ```sh
   git clone https://github.com/samiramkr/chrome-extension-copy-to-file.git
   cd chrome-extension-copy-to-file
   npm ci
   ```

2. Build the Chrome extension:

   ```sh
   npm run build
   ```

3. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select `.output/chrome-mv3`.
4. Note the extension ID shown by Chrome and configure Google OAuth as described below. Keep the unpacked extension in the same directory so its ID does not change.

For iterative development, run `npm run dev` and load the development build directory reported by WXT. Reload the extension from `chrome://extensions` when needed after changing the source.

## Google OAuth configuration

Use your own development project or ask a project maintainer to configure your build. The checked-in Chrome client ID belongs to an existing project and will not normally match a local build. Do not commit credentials or secrets.

1. In a Google Cloud project, enable the **Google Docs API**, **Google Drive API**, and **Google Picker API**.
2. Configure the OAuth consent screen with an external audience and the `https://www.googleapis.com/auth/drive.file` scope. While the app is in testing, add each tester's Google account under **Audience → Test users**.
3. Create a **Chrome extension** OAuth client using the extension ID shown in `chrome://extensions`.
4. In the **same Cloud project**, create a **Web application** OAuth client. Add `https://<extension-id>.chromiumapp.org/` as an authorized redirect URI, replacing `<extension-id>` with the actual ID. The web client is used only to open Google's Picker; its client secret is not needed by the extension.
5. In your build shell, set the two public client IDs and rebuild:

   ```sh
   export GOOGLE_CHROME_CLIENT_ID="your-chrome-client-id.apps.googleusercontent.com"
   export VITE_GOOGLE_PICKER_WEB_CLIENT_ID="your-web-client-id.apps.googleusercontent.com"
   npm run build
   ```

6. Reload the unpacked extension in `chrome://extensions`. If its ID changes, update the Chrome client and web redirect URI to match. Use the same Google account in Chrome and the Picker.

Client IDs are identifiers, not client secrets. Never put a web client secret, access token, or credentials file in the extension or repository. A testing-mode project only permits its listed test users; a public release may require Google verification. Do not publish a test project's settings as the release configuration without coordinating with its maintainers.

## First use

1. Click the extension icon and choose **Sign in with Google**.
2. Choose **Choose from Google Drive**, select a Google Doc in Google's window, then reopen the extension to see the result. Alternatively, create a new document, or connect by URL or ID if you have already granted the extension access to it. You need edit access to save. The list shows locally remembered destinations, not your complete Drive history.
3. Select text on a supported webpage, then choose one of:
   - **Save** on the floating toolbar. Depending on your settings, you can enter a tag first.
   - Right-click the selection and choose **Save to Google Docs**.
   - Press `Ctrl+Shift+S` (`Command+Shift+S` on macOS). Change the shortcut at `chrome://extensions/shortcuts` if it is unavailable or conflicts with another shortcut.
4. Open the selected document from the popup to see the saved text. New entries are inserted at the beginning of the document.

The toolbar's pencil opens an editor before saving; the globe lets you translate and save the original together with the translation. Both flows also accept a tag. The context-menu and shortcut actions save without prompting for a tag.

## Save options and history

The popup enables these options by default:

- **Include source URL** adds a link to the page in the document entry.
- **Include timestamp** adds the local date and time.
- **Prompt for tag when saving** applies to the toolbar's Save action.
- **Show edit diff colors** marks additions in green and underlined, and removals in red with strikethrough. Removed text remains visible in the document when this option is enabled.

The popup displays up to 20 recent saves and offers **Clear** to remove that local history. Clearing history does not remove entries from Google Docs.

## Access and privacy

- The content script runs on pages matching `<all_urls>` and reads the selection to display the toolbar. Saving sends the selected text and page URL to the extension; the text and any enabled source link are then sent to Google Docs.
- `contextMenus` adds the right-click action; `scripting` reads the selection for the keyboard shortcut, and the manifest also requests `activeTab`.
- `identity` is used for Google sign-in. The `drive.file` scope limits new API access to documents created by the extension or explicitly selected through Google's Picker. Switching the destination does not revoke access to earlier selections; Google may retain access to several selected files.
- If you previously granted broader permissions to this application, changing the requested scopes does not automatically revoke those grants. Review or remove the app's access in your [Google Account connections](https://myaccount.google.com/connections); removing access can revoke access to all documents for that app.
- `storage` keeps preferences, target and recent document details, and used tags in Chrome sync storage. Recent-save history is stored locally and includes a text excerpt, URL, tag, and timestamp, even if the source-link option is off.
- Translation sends the selected text to `translate.googleapis.com`. The chosen target language is stored in the current page's local storage.
- The manifest declares host access for the Google Docs and Drive API endpoints. Sign-out removes the cached token and attempts to revoke it; it does not clear saved preferences, history, or document content.

## Limitations

- Chrome restricts extensions on pages such as `chrome://` pages and the Chrome Web Store. Some pages, embedded content, or selection types may not support the toolbar or shortcut.
- Translation depends on an unofficial Google Translate endpoint. The manifest does not declare host access for that endpoint, so translation may fail; the service may also change or become unavailable.
- A network connection, a working OAuth configuration, and permission to edit the selected document are required for saving. Use the same Google account for Chrome sign-in and the Picker. If access is denied or revoked, select the document again and check your Google permissions.

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the WXT development build for Chrome |
| `npm run build` | Build the Chrome extension |
| `npm run zip` | Package the Chrome build |
| `npm test` | Run the Google Docs and Drive API tests |
| `npm run lint` | Lint the project with ESLint |
| `npm run typecheck` | Check TypeScript types without emitting files |
