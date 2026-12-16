export type ChatMode = "mock" | "live";

const rawMode = process.env.NEXT_PUBLIC_SCOOBY_MODE;

export const CHAT_MODE: ChatMode = rawMode === "live" ? "live" : "mock";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://chatbot-back-iota.vercel.app/v1"
).replace(/\/+$/, "");

export const HAS_API_CONFIG = API_BASE_URL.length > 0;
