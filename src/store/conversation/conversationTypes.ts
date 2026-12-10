import type { Conversation, ConversationListMeta, ConversationMeta } from '@/types/Conversation';
import type {
  AssigneeTypes,
  ConversationStatus,
  SortTypes,
} from '@/types/common/ConversationStatus';
import type { Message } from '@/types/Message';
import { MESSAGE_STATUS, MESSAGE_TYPES } from '@/constants';
import { Agent, ConversationPriority, Team } from '@/types';
import type { TemplateSendParams } from '@/types/MessageTemplate';

export interface ConversationListAPIResponse {
  data: {
    meta: ConversationListMeta;
    payload: Conversation[];
  };
}

export interface MessagesAPIResponse {
  meta: ConversationMeta;
  payload: Message[];
}

export interface ConversationAPIResponse {
  data: Conversation;
}

export interface ConversationListResponse {
  meta: ConversationListMeta;
  conversations: Conversation[];
}

export interface ConversationResponse {
  conversation: Conversation;
}

export interface ConversationPayload {
  page: number;
  status: ConversationStatus;
  assigneeType: AssigneeTypes;
  sortBy: SortTypes;
  inboxId?: number;
}

export interface ToggleConversationStatusPayload {
  conversationId: number;
  payload: {
    status: ConversationStatus;
    snoozed_until: number | null;
  };
}

export interface ToggleConversationStatusResponse {
  conversationId: number;
  currentStatus: ConversationStatus;
  snoozedUntil: number | null;
}

export interface ToggleConversationStatusAPIResponse {
  payload: {
    conversation_id: number;
    current_status: ConversationStatus;
    snoozed_until: number | null;
    success: boolean;
  };
}

export interface UpdateCustomAttributesPayload {
  conversationId: number;
  customAttributes: Record<string, unknown>;
}

export interface CustomAttributesAPIResponse {
  custom_attributes: Record<string, unknown> | null;
}

export interface UpdateCustomAttributesResponse {
  conversationId: number;
  customAttributes: Record<string, string>;
}

export interface ApiErrorResponse {
  success: boolean;
  errors: string[];
}

export interface MessagesPayload {
  conversationId: number;
  beforeId?: number | null;
  afterId?: number | null;
  // Replace the stored messages with this response (search navigation) instead
  // of merging, so the target's window has no gap with previously loaded messages.
  resetMessages?: boolean;
}

export interface MessagesResponse {
  meta: ConversationMeta;
  messages: Message[];
  conversationId: number;
}

export interface AttachmentFile {
  uri: string;
  type: string;
  fileName: string;
  name?: string;
  fileSize?: number;
  originalPath?: string;
}

export interface SendMessagePayload {
  conversationId: number;
  message: string;
  private: boolean;
  sender: {
    id: number;
    thumbnail?: string;
  };
  file?: AttachmentFile;
  contentAttributes?: {
    inReplyTo: number;
  };
  templateParams?: TemplateSendParams;
  ccEmails?: string;
  bccEmails?: string;
  toEmails?: string;
}

export interface PendingMessage extends SendMessagePayload {
  content: string | null;
  id: string;
  echoId: string;
  status: typeof MESSAGE_STATUS.PROGRESS;
  createdAt: number;
  messageType: typeof MESSAGE_TYPES.OUTGOING;
  attachments: { id: string }[] | null;
  senderId: number;
  senderType: string;
}

export type MessageBuilderPayload =
  | FormData
  | {
      content: string;
      private: boolean;
      echo_id: string;
      content_attributes?: Record<string, unknown>;
      cc_emails?: string;
      bcc_emails?: string;
      template_params?: TemplateSendParams;
    };

export interface SendMessageAPIResponse {
  id: number;
  content: string;
  inbox_id: number;
  echo_id: string;
  conversation_id: number;
  message_type: typeof MESSAGE_TYPES;
  content_type: string;
  status: typeof MESSAGE_STATUS;
  content_attributes?: Record<string, unknown>;
  created_at: number;
  private: boolean;
  source_id: string | null;
  sender: {
    id: number;
    name: string;
    available_name: string;
    avatar_url: string;
    type: string;
    availability_status: string;
    thumbnail: string;
  };
}

export interface BulkActionPayload {
  type: string;
  ids: number[];
  fields?: BulkActionFields;
  labels?: BulkActionLabels;
}

export interface BulkActionFields {
  status?: ConversationStatus;
  assignee_id?: number;
  team_id?: number;
}

export interface BulkActionLabels {
  add?: string[];
  remove?: string[];
}

export interface AssigneePayload {
  conversationId: number;
  assigneeId?: number;
  teamId?: number;
}

export interface AssignTeamPayload {
  conversationId: number;
  teamId: string;
}

export interface AssignTeamAPIResponse {
  data: {
    payload: Team;
  };
}

export interface AssigneeAPIResponse {
  data: {
    payload: Agent;
  };
}

export interface MarkMessagesUnreadPayload {
  conversationId: number;
}

export interface MuteOrUnmuteConversationPayload {
  conversationId: number;
}

export interface MarkMessageReadPayload {
  conversationId: number;
}

export interface MarkMessagesUnreadAPIResponse {
  id: number;
  unread_count: number;
  agent_last_seen_at: number;
}

export interface MarkMessageReadAPIResponse {
  id: number;
  agent_last_seen_at: number;
  unread_count: number;
}

export interface MarkMessageReadOrUnreadResponse {
  conversationId: number;
  agentLastSeenAt: number;
  unreadCount: number;
}

export interface ConversationLabelPayload {
  conversationId: number;
  labels: string[];
}

export interface DeleteMessagePayload {
  conversationId: number;
  messageId: number;
}

export interface DeleteMessageAPIResponse {
  data: Message;
}

export interface TypingPayload {
  conversationId: number;
  typingStatus: 'off' | 'on';
  isPrivate: boolean;
}

export interface TogglePriorityPayload {
  conversationId: number;
  priority: ConversationPriority;
}

export interface RetryMessagePayload {
  conversationId: number;
  messageId: number | string;
}

export interface TranslateMessagePayload {
  conversationId: number;
  messageId: number;
  targetLanguage: string;
}

export interface TranslateMessageAPIResponse {
  content: string;
}

export interface CreateConversationMessage {
  content: string;
  cc_emails?: string;
  bcc_emails?: string;
  template_params?: TemplateSendParams;
}

export interface CreateConversationJSONPayload {
  inbox_id: number;
  contact_id: number;
  source_id: string;
  assignee_id: number;
  message: CreateConversationMessage;
  additional_attributes?: {
    mail_subject: string;
  };
}

export interface CreateConversationPayload {
  body: CreateConversationJSONPayload | FormData;
  contentType: string;
}
