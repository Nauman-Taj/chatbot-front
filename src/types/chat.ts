export type MessageRole = "user" | "assistant";

export type MessageStatus = "ready" | "pending" | "error" | "stopped";

export type ChatMessage = {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  status: MessageStatus;
  /**
   * Marks content that was produced by local demo logic, not a real model.
   */
  isDemo?: boolean;
  errorCode?: string | null;
};

export type Conversation = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
};

export type User = {
  id: string;
  email: string;
  name: string;
  createdAt: string;
};
