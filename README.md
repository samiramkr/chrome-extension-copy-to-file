# Save to Google Docs

Save selected text from web pages to a Google Doc, with an optional source link, timestamp, and tag. Use the floating selection toolbar, the right-click menu, or a keyboard shortcut; manage your destination, options, and recent saves in the extension popup.

![Selection toolbar with Save, edit, and translate actions](docs/images/selection-toolbar.png)

## Requirements

- Google Chrome and a Google account with access to an editable Google Doc.
- Node.js and npm to build the extension.
- A Google Cloud project and OAuth client configured for your extension ID, unless the checked-in client is already authorized for your build and account.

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
4. Note the extension ID shown by Chrome and configure Google OAuth as described below if sign-in does not work with the checked-in client.

For iterative development, run `npm run dev` and load the development build directory reported by WXT. Reload the extension from `chrome://extensions` when needed after changing the source.

## Google OAuth configuration

The client ID in `wxt.config.ts` belongs to the existing project and may not work for a different extension ID or Google account. To configure your own:

1. Create or select a Google Cloud project and enable the **Google Docs API** and **Google Drive API**.
2. Configure its OAuth consent screen and audience. If the app is in testing mode, add your Google account as a test user. Request the `documents` and `drive.readonly` scopes declared in `wxt.config.ts`.
3. Create a Chrome Extension OAuth client using the extension ID displayed in `chrome://extensions`. A different installation or build key can produce a different ID; use the ID of the build you intend to run.
4. Replace the client ID in `wxt.config.ts`, rebuild, and reload the extension. Confirm the extension ID still matches the OAuth client, then sign in through the popup.

The OAuth client must be authorized for the account and extension ID in use. Google may require verification before an app requesting these scopes can be used outside its configured testing audience.

## First use

1. Click the extension icon and choose **Sign in with Google**.
2. In **Save to**, choose a recent Google Doc, connect one by URL or ID, or create a new document. You need edit access to save to it.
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
- `identity` is used for Google sign-in. The `documents` scope allows access to Google Docs, and `drive.readonly` allows read-only Drive access to list recent documents; these are broader than access to just the selected document.
- `storage` keeps preferences, target and recent document details, and used tags in Chrome sync storage. Recent-save history is stored locally and includes a text excerpt, URL, tag, and timestamp, even if the source-link option is off.
- Translation sends the selected text to `translate.googleapis.com`. The chosen target language is stored in the current page's local storage.
- The manifest declares host access for the Google Docs and Drive API endpoints. Sign-out removes the cached token and attempts to revoke it; it does not clear saved preferences, history, or document content.

## Limitations

- Chrome restricts extensions on pages such as `chrome://` pages and the Chrome Web Store. Some pages, embedded content, or selection types may not support the toolbar or shortcut.
- Translation depends on an unofficial Google Translate endpoint. The manifest does not declare host access for that endpoint, so translation may fail; the service may also change or become unavailable.
- A network connection, a working OAuth configuration, and permission to edit the selected document are required for saving. Check the popup, Chrome extension ID, and Google Cloud consent settings if sign-in or saving fails.

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the WXT development build for Chrome |
| `npm run build` | Build the Chrome extension |
| `npm run zip` | Package the Chrome build |
| `npm test` | Run the Google Docs and Drive API tests |
| `npm run lint` | Lint the project with ESLint |
| `npm run typecheck` | Check TypeScript types without emitting files |
