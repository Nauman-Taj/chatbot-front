export type ChatMode = "mock" | "live";

const DEFAULT_REMOTE_API_BASE_URL = "https://chatbot-back-iota.vercel.app/v1";

const rawMode = process.env.NEXT_PUBLIC_SCOOBY_MODE;

export const CHAT_MODE: ChatMode = rawMode === "live" ? "live" : "mock";

const configuredApiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").trim().replace(/\/+$/, "");

// Use the same-origin /v1 rewrite in production unless a non-default API URL
// is configured (for example http://localhost:4000/v1 for local live mode).
export const API_BASE_URL =
  !configuredApiBaseUrl ||
  configuredApiBaseUrl === DEFAULT_REMOTE_API_BASE_URL ||
  configuredApiBaseUrl === "/v1"
    ? "/v1"
    : configuredApiBaseUrl;

export const HAS_API_CONFIG = API_BASE_URL.length > 0;
