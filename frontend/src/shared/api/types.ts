export type RoleCode = "CUSTOMER" | "AGENT" | "SUPERVISOR" | "DEPARTMENT_SUPERVISOR";

export type TicketStatus =
  | "NEW"
  | "IN_PROGRESS"
  | "RESOLVED"
  | "CLOSED"
  | "CANCELLED";

export type TicketPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export type MessageVisibility = "PUBLIC" | "INTERNAL";

export type MessageSenderType =
  | "CUSTOMER"
  | "AGENT"
  | "SUPERVISOR"
  | "AI_BOT"
  | "SYSTEM";

export type MessageDirection = "INBOUND" | "OUTBOUND" | "INTERNAL";

export type MessageDeliveryStatus =
  | "PENDING"
  | "SENT"
  | "DELIVERED"
  | "FAILED";

export type ChannelCode = "WEB_FORM" | "EMAIL" | "LIVE_CHAT" | "FACEBOOK" | "ZALO" | "TELEGRAM";

export type SlaMetric = "FIRST_RESPONSE" | "RESOLUTION";

export type SlaTrackingStatus =
  | "RUNNING"
  | "COMPLETED"
  | "CANCELLED";

export type SlaEventType = "WARNING" | "BREACH";

export type KbAccessScope = "PUBLIC" | "INTERNAL_AGENT";

export type KbVersionStatus =
  | "DRAFT"
  | "IN_REVIEW"
  | "PUBLISHED"
  | "REJECTED"
  | "ARCHIVED";

export type AiTaskType = "RAG_SUGGESTION" | "AUTO_REPLY";

export type AiRunOutcome =
  | "SUGGESTED"
  | "CLARIFICATION_REQUIRED"
  | "AUTO_SENT"
  | "FALLBACK_TO_AGENT"
  | "FAILED";

export type AiFallbackReason =
  | "NO_RELEVANT_KB"
  | "CONFLICTING_SOURCES"
  | "OUTDATED_OR_REVOKED_KB"
  | "LOW_CONFIDENCE"
  | "OUT_OF_AUTO_SCOPE"
  | "CUSTOMER_REQUESTED_HUMAN"
  | "CITATION_INVALID"
  | "AI_SERVICE_ERROR"
  | "QUERY_NEEDS_CLARIFICATION"
  | "QUERY_PLAN_INVALID"
  | "RAG_OUTPUT_INVALID"
  | "INPUT_LIMIT_EXCEEDED"
  | "RULE_SOURCE_MISMATCH"
  | "CONTEXT_LIMIT_EXCEEDED"
  | "REQUEST_DEADLINE_EXCEEDED";

export type AiFeedbackDecision =
  | "ACCEPTED_AS_IS"
  | "EDITED_AND_SENT"
  | "REJECTED"
  | "ESCALATED";

export type ClassificationOutcome =
  | "APPLIED"
  | "REVIEW_REQUIRED"
  | "SKIPPED"
  | "FAILED";

export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface CategoryDto {
  id: number;
  code: string;
  name: string;
  isActive: boolean;
}

export interface TeamDto {
  id: number;
  code: string;
  name: string;
  supervisorId: number;
  supervisorName: string;
  memberCount: number;
  isActive: boolean;
}

export interface AttachmentSummaryDto {
  id: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface AttachmentDto {
  id: number;
  messageId: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface CsatSummaryDto {
  eligible: boolean;
  submitted: boolean;
  score: number | null;
  comment: string | null;
  submittedAt: string | null;
}

export interface CustomerTicketDetailDto {
  id: number;
  ticketCode: string;
  subject: string;
  description: string;
  status: TicketStatus;
  channelId: number;
  categoryId: number | null;
  assignedAgentName: string | null;
  resolutionCode: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  csat: CsatSummaryDto;
  orderCode?: string | null;
}

export interface CustomerMessageDto {
  id: number;
  senderType: MessageSenderType;
  senderDisplayName: string;
  direction: MessageDirection;
  isAutoAck: boolean;
  body: string;
  occurredAt: string;
  citations: unknown[];
  attachments: AttachmentSummaryDto[];
}

export interface CsatResponse {
  ticketId: number;
  score: number;
  comment: string | null;
  submittedAt: string;
}

export interface QueueSla {
  state: "OVERDUE" | "WARNING" | "RUNNING" | "LATE" | "ON_TIME";
  metric: "FIRST_RESPONSE" | "RESOLUTION";
  deadlineAt: string;
}

export interface StaffTicketDetailDto {
  nativeProvider?: SocialProvider | null;
  customerName?: string | null;
  sla?: QueueSla | null;
  id: number;
  ticketCode: string;
  conversationId: number | null;
  parentTicketId: number | null;
  subject: string;
  description: string | null;
  status: TicketStatus;
  priority: TicketPriority;
  resolutionCode: string | null;
  cancelReason: string | null;
  channelId: number;
  categoryId: number | null;
  teamId: number | null;
  assignedAgentId: number | null;
  customerId: number | null;
  allowedTransitions: TicketStatus[];
  resolvedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  orderCode?: string | null;
}

export interface StaffMessageDto {
  id: number;
  ticketId: number;
  senderUserId: number | null;
  senderDisplayName: string;
  senderType: MessageSenderType;
  direction: MessageDirection;
  visibility: MessageVisibility;
  isAutoAck: boolean;
  body: string;
  deliveryStatus: MessageDeliveryStatus;
  occurredAt: string;
  attachments: AttachmentSummaryDto[];
}

export interface StaffMessageCreateResponse {
  message: StaffMessageDto;
}

export interface TicketEventDto {
  id: number;
  ticketId: number;
  actorId: number | null;
  actionType: string;
  fieldName: string | null;
  oldValue: string | null;
  newValue: string | null;
  reason: string | null;
  createdAt: string;
}

export interface WebIntakeRequest {
  subject: string;
  description: string;
  categoryId?: number | null;
  contact?: {
    fullName?: string;
    email?: string;
    phone?: string;
  } | null;
  attachmentIds?: number[];
  orderCode?: string | null;
}

export interface StaffPurchaseLookupDto {
  orderCode: string;
  purchasedAt: string;
  productSummary: string;
  totalVnd: number;
  customerName: string;
  customerPhone: string | null;
  customerEmail: string | null;
}

export interface WebIntakeResponse {
  requestId: number;
  idempotencyKey: string;
  processStatus: string;
  ticketId: number | null;
  ticketCode: string | null;
  duplicate: boolean;
  receivedAt: string;
}

export interface SlaPauseDto {
  id: number;
  pausedAt: string;
  resumedAt: string | null;
  reason: string;
}

export interface EscalationActionDto {
  id: number;
  slaEventId: number;
  handledBy: number;
  handledByName: string | null;
  action: string;
  note: string | null;
  handledAt: string;
}

export interface SlaEventDto {
  id: number;
  ticketSlaId: number;
  ticketId: number | null;
  metric: SlaMetric | null;
  eventType: SlaEventType;
  createdAt: string;
  actions: EscalationActionDto[];
}

export interface TicketSlaDetailDto {
  id: number;
  ticketId: number;
  metric: SlaMetric;
  targetSeconds: number;
  warningRatio: number;
  startedAt: string;
  deadlineAt: string;
  completedAt: string | null;
  trackingStatus: SlaTrackingStatus;
  breachedAt: string | null;
  pauses: SlaPauseDto[];
  events: SlaEventDto[];
}

export interface NotificationDto {
  ticketCode?: string;
  customerName?: string | null;
  customerMessageId?: number | null;
  id: number;
  recipientId: number;
  ticketId: number;
  slaEventId: number | null;
  assignmentHistoryId: number | null;
  deliveryStatus: string;
  createdAt: string;
  sentAt: string | null;
  readAt: string | null;
}

export interface ClassificationResultDto {
  id: number;
  ticketId: number;
  suggestedCategoryId: number | null;
  confidence: number | null;
  modelVersion: string | null;
  outcome: ClassificationOutcome;
  failureReason: string | null;
  createdAt: string;
}

export interface KbVersionDto {
  id: number;
  articleId: number;
  versionNumber: number;
  title: string;
  summary: string | null;
  content: string;
  status: KbVersionStatus;
  createdBy: number;
  reviewedBy: number | null;
  revokedBy: number | null;
  revokeReason: string | null;
  reviewNote: string | null;
  publishedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
}

export interface KbArticleDetailDto {
  id: number;
  articleCode: string;
  categoryId: number | null;
  accessScope: KbAccessScope;
  allowAutoReply: boolean;
  createdAt: string;
  updatedAt: string;
  versions: KbVersionDto[];
}

export interface KbChunkDto {
  id: number;
  versionId: number;
  chunkIndex: number;
  heading: string | null;
  content: string;
  tokenCount: number;
  isActive: boolean;
}

export interface AiCitationDto {
  id: number;
  kbChunkId: number;
  kbVersionId: number;
  articleId: number;
  articleCode: string;
  articleTitle: string;
  heading: string | null;
  excerpt: string;
  relevanceScore: number | null;
  citationOrder: number;
  intentIds: string[];
}

export interface AiFeedbackDto {
  id: number;
  aiRunId: number;
  agentId: number;
  decision: AiFeedbackDecision;
  note: string | null;
  createdAt: string;
}

export interface AiRunDto {
  id: number;
  ticketId: number;
  taskType: AiTaskType;
  modelName: string;
  promptVersion: string | null;
  outcome: AiRunOutcome;
  answerText: string | null;
  confidence: number | null;
  fallbackReason: AiFallbackReason | null;
  latencyMs: number | null;
  createdAt: string;
  citations: AiCitationDto[];
  feedback: AiFeedbackDto | null;
}

export interface RoutingRuleDto {
  id: number;
  categoryId: number;
  teamId: number;
  confidenceThreshold: number;
  autoAssignEnabled: boolean;
  isActive: boolean;
}

export interface ReviewQueueItemDto {
  ticketId: number;
  ticketCode: string;
  subject: string;
  priority: TicketPriority;
  status: TicketStatus;
  version: number;
  createdAt: string;
  latestClassification: ClassificationResultDto | null;
}

export interface AssignmentResultDto {
  ticketId: number;
  status: TicketStatus;
  categoryId: number | null;
  teamId: number | null;
  assignedAgentId: number | null;
  assignmentSource: "AUTO" | "MANUAL";
  version: number;
  assignedAt: string;
}

export interface SlaTargetDto {
  id: number;
  metric: SlaMetric;
  targetSeconds: number;
  warningRatio: number;
}

export interface SlaPolicyDto {
  id: number;
  name: string;
  priority: TicketPriority;
  version: number;
  isActive: boolean;
  createdAt: string;
  targets: SlaTargetDto[];
}

export interface ChannelAccountDto {
  id: number;
  channelId: number;
  channelCode: ChannelCode;
  accountCode: string;
  displayName: string;
  configMetadata: string | null;
  active: boolean;
  createdAt: string;
}

export interface ChannelWithAccountsDto {
  id: number;
  code: ChannelCode;
  name: string;
  active: boolean;
  accounts: ChannelAccountDto[];
}

export type InboundProcessStatus =
  | "RECEIVED"
  | "PROCESSED"
  | "DUPLICATE"
  | "FAILED";

export interface InboundEventSummaryDto {
  id: number;
  channelAccountId: number;
  externalEventId: string;
  idempotencyKey: string | null;
  processStatus: InboundProcessStatus;
  ticketId: number | null;
  messageId: number | null;
  errorCode: string | null;
  receivedAt: string;
  processedAt: string | null;
}


export type SocialProvider = "FACEBOOK" | "TELEGRAM";
export interface SocialIntegrationStatus {
  provider: SocialProvider;
  accountCode: string;
  configured: boolean;
  active: boolean;
  callbackPath: string;
  callbackUrl: string | null;
}

export interface SocialIntegrationCheck {
  provider: SocialProvider;
  tokenValid: boolean;
  webhookMatches: boolean | null;
  message: string;
}
