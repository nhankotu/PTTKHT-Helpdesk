import { z } from "zod";
import { api } from "../../shared/api/client";

const turn = z.object({
  id: z.number().int().positive(),
  conversationId: z.string().uuid(),
  question: z.string(),
  answer: z.string(),
  sentMs: z.number(),
  endedMs: z.number().nullish(),
  aiRating: z.number().int().min(1).max(5).nullish(),
  productId: z.string().nullish(),
  outcome: z.enum(["CONFIRM", "ANSWER", "ASK", "HANDOFF"]),
  citations: z.string(),
  ticketId: z.number().int().positive().nullish(),
  ticketStatus: z.string().nullish(),
});
const history = z.object({
  turns: z.array(turn),
  nowMs: z.number(),
  more: z.boolean(),
});
export type Turn = z.infer<typeof turn>;
export type History = z.infer<typeof history>;
export const idleMs = 30 * 60 * 1000;
export const endMs = 24 * 60 * 60 * 1000;

export function isStaff(turn?: Turn) {
  return (
    !!turn?.ticketId &&
    !["CLOSED", "CANCELLED"].includes(turn.ticketStatus ?? "")
  );
}

export function divider(previous: Turn | undefined, current: Turn) {
  if (!previous || current.conversationId !== previous.conversationId)
    return "Cuộc trò chuyện mới";
  if (current.sentMs - previous.sentMs >= idleMs)
    return "Tiếp tục sau khi tạm nghỉ";
  return null;
}

export function chatPath(guest: boolean) {
  return guest ? "/guest/chat" : "/customer/chat";
}
export async function loadHistory(
  guest: boolean,
  signal?: AbortSignal,
  before?: number,
) {
  return history.parse(
    (
      await api.get(chatPath(guest), {
        signal,
        params: { before },
        withCredentials: true,
      })
    ).data,
  );
}
export async function postChat(
  guest: boolean,
  body: {
    question: string;
    lastId: number;
    requestId: string;
    viewingId?: string;
    resume: boolean;
  },
) {
  return history.parse(
    (
      await api.post(chatPath(guest), body, {
        timeout: 35000,
        withCredentials: true,
      })
    ).data,
  );
}
export async function finishChat(guest: boolean, last: Turn, rating?: number) {
  const result = await api.post(
    chatPath(guest) + "/finish",
    { conversationId: last.conversationId, lastId: last.id, rating },
    { withCredentials: true },
  );
  return history.parse(result.data);
}

export async function claimChat(conversationId: string) {
  return history.parse(
    (
      await api.post(
        "/customer/chat/claim",
        { conversationId },
        { withCredentials: true },
      )
    ).data,
  );
}
