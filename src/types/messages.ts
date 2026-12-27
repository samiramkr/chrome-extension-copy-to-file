// ─── Chrome Message Types ───

export interface GetAuthTokenMessage {
  type: "GET_AUTH_TOKEN";
}

export interface SaveTextMessage {
  type: "SAVE_TEXT";
  text: string;
  url: string;
  tag: string;
  originalText?: string;
}

export interface TranslateTextMessage {
  type: "TRANSLATE_TEXT";
  text: string;
  targetLang: string;
}

export interface ShowNotificationMessage {
  type: "SHOW_NOTIFICATION";
  message: string;
}

export interface StartPickerMessage {
  type: "START_PICKER";
}

export interface GetPickerStatusMessage {
  type: "GET_PICKER_STATUS";
}

export interface SetTargetDocumentMessage {
  type: "SET_TARGET_DOCUMENT";
  docId: string;
  title: string;
}

export type ExtensionMessage =
  | GetAuthTokenMessage
  | SaveTextMessage
  | TranslateTextMessage
  | ShowNotificationMessage
  | StartPickerMessage
  | GetPickerStatusMessage
  | SetTargetDocumentMessage;

export interface PickerStatus {
  phase: "running" | "success" | "error";
  message: string;
  docId?: string;
}

// ─── Response Types ───

export interface SuccessTokenResponse {
  success: true;
  token: string;
}

export interface SuccessResponse {
  success: true;
}

export interface TranslateSuccessResponse {
  success: true;
  translatedText: string;
}

export interface ErrorResponse {
  success: false;
  error: string;
}

export type AuthResponse = SuccessTokenResponse | ErrorResponse;
export type SaveResponse = SuccessResponse | ErrorResponse;
export type TranslateResponse = TranslateSuccessResponse | ErrorResponse;
