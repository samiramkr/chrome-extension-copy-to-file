import { useState, useEffect, useCallback } from "react";
import { createDoc, extractDocId } from "@/utils/google-docs";
import { getEditableDriveDoc } from "@/utils/google-drive";
import type { PickerStatus, RecentDoc, SyncStorage } from "@/types";

interface DocSelectorProps {
  token: string;
  showMessage: (type: "success" | "error" | "info", text: string) => void;
}

export function DocSelector({ token, showMessage }: DocSelectorProps) {
  const [docs, setDocs] = useState<RecentDoc[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [showManualConnect, setShowManualConnect] = useState(false);
  const [showCreateDoc, setShowCreateDoc] = useState(false);
  const [docUrl, setDocUrl] = useState("");
  const [newDocTitle, setNewDocTitle] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [creating, setCreating] = useState(false);
  const [picking, setPicking] = useState(false);
  const [pickerStatus, setPickerStatus] = useState<PickerStatus | null>(null);

  const loadDocs = useCallback(async () => {
    const result = await chrome.storage.sync.get<SyncStorage>([
      "targetDocId",
      "targetDocTitle",
      "recentDocs",
    ]);
    const stored = result.recentDocs || [];
    if (result.targetDocId && !stored.some((doc) => doc.docId === result.targetDocId)) {
      stored.unshift({
        docId: result.targetDocId,
        title: result.targetDocTitle || "Document",
      });
    }
    setDocs(stored);
    setSelectedDocId(result.targetDocId || "");
  }, []);

  useEffect(() => {
    let pickerStatusChanged = false;
    void loadDocs().catch((error: unknown) => {
      console.error("Could not load saved documents:", error);
      setPickerStatus({ phase: "error", message: "Could not load saved documents." });
    });

    const onChanged = (
      changes: { [key: string]: chrome.storage.StorageChange },
      area: string
    ) => {
      if (area === "sync" && (changes.targetDocId || changes.recentDocs)) {
        void loadDocs().catch((error: unknown) => {
          console.error("Could not refresh saved documents:", error);
        });
      }
      if (area === "session" && changes.pickerStatus) {
        pickerStatusChanged = true;
        const status = changes.pickerStatus.newValue as PickerStatus | undefined;
        setPickerStatus(status || null);
        setPicking(status?.phase === "running");
      }
    };
    chrome.storage.onChanged.addListener(onChanged);
    void (async () => {
      try {
        const { pickerStatus: status } = await chrome.storage.session.get<{
          pickerStatus?: PickerStatus;
        }>("pickerStatus");
        const response: { success: boolean; running?: boolean } =
          await chrome.runtime.sendMessage({ type: "GET_PICKER_STATUS" });
        if (!response.success) {
          throw new Error("Could not check Google Picker status.");
        }
        if (pickerStatusChanged) return;
        if (status?.phase === "running" && !response.running) {
          setPickerStatus({
            phase: "error",
            message: "Document selection was interrupted. Please try again.",
          });
        } else {
          setPickerStatus(status || null);
        }
        setPicking(Boolean(response.running) && status?.phase === "running");
      } catch (error) {
        setPickerStatus({
          phase: "error",
          message: error instanceof Error ? error.message : "Could not check Google Picker status.",
        });
      }
    })();

    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, [loadDocs]);

  const handleSelectChange = async (value: string) => {
    if (value === "__connect__") {
      setShowManualConnect(true);
      setShowCreateDoc(false);
      return;
    }
    if (value === "__create__") {
      setShowCreateDoc(true);
      setShowManualConnect(false);
      return;
    }

    try {
      const doc = await getEditableDriveDoc(token, value);
      await saveTargetDoc(doc.docId, doc.title);
      setSelectedDocId(doc.docId);
      setShowManualConnect(false);
      setShowCreateDoc(false);
      await loadDocs();
      showMessage("success", `Now saving to "${doc.title}"`);
    } catch (error) {
      showMessage("error", error instanceof Error ? error.message : "Could not select document.");
    }
  };

  const handleConnect = async () => {
    const id = extractDocId(docUrl);
    if (!id) {
      showMessage("error", "Invalid Google Doc URL or ID.");
      return;
    }

    setConnecting(true);
    try {
      const info = await getEditableDriveDoc(token, id);
      await saveTargetDoc(info.docId, info.title);
      setSelectedDocId(info.docId);
      setShowManualConnect(false);
      setDocUrl("");
      await loadDocs();
      showMessage("success", `Connected to "${info.title}"`);
    } catch (error) {
      showMessage(
        "error",
        `Could not connect: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    } finally {
      setConnecting(false);
    }
  };

  const handleCreate = async () => {
    const title = newDocTitle.trim() || "My Saved Snippets";
    setCreating(true);
    try {
      const info = await createDoc(token, title);
      await saveTargetDoc(info.docId, info.title);
      setSelectedDocId(info.docId);
      setShowCreateDoc(false);
      setNewDocTitle("");
      await loadDocs();
      showMessage("success", `Created and connected "${info.title}"`);
    } catch (error) {
      showMessage(
        "error",
        `Could not create doc: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    } finally {
      setCreating(false);
    }
  };

  const handlePicker = async () => {
    setPicking(true);
    try {
      const response: { success: boolean; error?: string } =
        await chrome.runtime.sendMessage({ type: "START_PICKER" });
      if (!response.success) {
        throw new Error(response.error || "Could not open Google Picker.");
      }
    } catch (error) {
      setPicking(false);
      setPickerStatus({
        phase: "error",
        message: error instanceof Error ? error.message : "Could not open Google Picker.",
      });
    }
  };

  const docLinkUrl =
    selectedDocId &&
    selectedDocId !== "__connect__" &&
    selectedDocId !== "__create__"
      ? `https://docs.google.com/document/d/${selectedDocId}/edit`
      : null;

  return (
    <div className="mb-1">
      <label className="block text-xs font-medium text-gray-500 mb-1.5">
        Save to:
      </label>
      <select
        value={selectedDocId}
        onChange={(e) => handleSelectChange(e.target.value)}
        disabled={picking || connecting || creating}
        className="w-full py-2 px-3 text-sm border border-gray-300 rounded-lg bg-white text-gray-800 outline-none cursor-pointer transition-colors focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
      >
        {docs.length === 0 && (
          <option value="" disabled>
            No docs yet — create or connect one
          </option>
        )}
        {docs.map((doc) => (
          <option key={doc.docId} value={doc.docId}>
            {doc.title}
          </option>
        ))}
        <option disabled>────────────</option>
        <option value="__connect__" className="text-blue-500 italic">
          📎 Connect by URL…
        </option>
        <option value="__create__" className="text-blue-500 italic">
          ✚ Create new doc…
        </option>
      </select>

      <button
        onClick={handlePicker}
        disabled={picking || connecting || creating}
        className="w-full mt-2 py-2.5 px-4 text-sm font-medium text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
      >
        {picking ? "Opening Google Picker…" : "Choose from Google Drive…"}
      </button>
      {pickerStatus && (pickerStatus.phase !== "success" || pickerStatus.docId === selectedDocId) && (
        <p role="status" className={`mt-2 text-xs ${pickerStatus.phase === "error" ? "text-red-600" : "text-gray-500"}`}>
          {pickerStatus.message}
        </p>
      )}
      <p className="mt-2 text-xs text-gray-500">
        Switching documents does not revoke access to previously selected documents.
      </p>

      {docLinkUrl && (
        <a
          href={docLinkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-xs text-blue-500 mt-1.5 hover:underline"
        >
          Open in Google Docs ↗
        </a>
      )}

      {/* Connect by URL */}
      {showManualConnect && (
        <div className="mt-2.5">
          <label className="block text-xs font-medium text-gray-500 mb-1.5">
            Google Doc URL or ID:
          </label>
          <p className="mb-1.5 text-xs text-gray-500">
            Only documents already shared with this extension can be connected by URL.
            To grant access to another document, choose it from Google Drive.
          </p>
          <input
            type="text"
            value={docUrl}
            onChange={(e) => setDocUrl(e.target.value)}
            placeholder="Paste Google Doc URL or document ID"
            className="w-full py-2 px-3 text-sm border border-gray-300 rounded-lg outline-none placeholder-gray-400 transition-colors focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
          />
          <button
            onClick={handleConnect}
            disabled={connecting}
            className="w-full mt-2 py-2.5 px-4 text-sm font-medium text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            {connecting ? "Connecting…" : "Connect Doc"}
          </button>
        </div>
      )}

      {/* Create New Doc */}
      {showCreateDoc && (
        <div className="mt-2.5">
          <label className="block text-xs font-medium text-gray-500 mb-1.5">
            New document title:
          </label>
          <input
            type="text"
            value={newDocTitle}
            onChange={(e) => setNewDocTitle(e.target.value)}
            placeholder="My Saved Snippets"
            className="w-full py-2 px-3 text-sm border border-gray-300 rounded-lg outline-none placeholder-gray-400 transition-colors focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
          />
          <button
            onClick={handleCreate}
            disabled={creating}
            className="w-full mt-2 py-2.5 px-4 text-sm font-medium text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            {creating ? "Creating…" : "Create Doc"}
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Storage Helpers ───

async function saveTargetDoc(docId: string, title: string): Promise<void> {
  const response: { success: boolean; error?: string } =
    await chrome.runtime.sendMessage({ type: "SET_TARGET_DOCUMENT", docId, title });
  if (!response.success) {
    throw new Error(response.error || "Could not save document destination.");
  }
}
