export type MessageRole = "user" | "assistant";

export type MessageStatus = "ready" | "pending" | "error";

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
};

export type Conversation = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
};
