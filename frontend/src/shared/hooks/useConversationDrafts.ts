import { useState } from "react";
import type { AiCitationDto, MessageVisibility } from "../api/types";

export interface ConversationDraft {
  body: string;
  file: File | null;
  citations?: AiCitationDto[];
}

export interface SubmittedDraft extends Pick<
  ConversationDraft,
  "body" | "file"
> {
  ticketId: number;
  visibility: MessageVisibility;
}

const emptyDraft: ConversationDraft = { body: "", file: null };
const draftKey = (ticketId: number, visibility: MessageVisibility) =>
  `${ticketId}:${visibility}`;

// Memory only: private drafts must not leak into browser storage or another session.
export function useConversationDrafts(
  ticketId: number,
  visibility: MessageVisibility = "PUBLIC",
) {
  const [drafts, setDrafts] = useState<Record<string, ConversationDraft>>({});
  const key = draftKey(ticketId, visibility);
  const draft = drafts[key] ?? emptyDraft;

  function updateDraft(patch: Partial<ConversationDraft>, mode = visibility) {
    const targetKey = draftKey(ticketId, mode);
    setDrafts((prev) => ({
      ...prev,
      [targetKey]: { ...(prev[targetKey] ?? emptyDraft), ...patch },
    }));
  }

  function clearSubmitted(submitted: SubmittedDraft) {
    const submittedKey = draftKey(submitted.ticketId, submitted.visibility);
    setDrafts((prev) => {
      const current = prev[submittedKey];
      if (!current) return prev;
      return {
        ...prev,
        [submittedKey]: {
          citations:
            current.body === submitted.body ? undefined : current.citations,
          body: current.body === submitted.body ? "" : current.body,
          file: current.file === submitted.file ? null : current.file,
        },
      };
    });
  }

  return { draft, updateDraft, clearSubmitted };
}
