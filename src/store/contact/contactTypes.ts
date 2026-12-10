import type { Contact, Conversation } from '@/types';
import type { Inbox } from '@/types/Inbox';
export interface ContactLabelsAPIResponse {
  payload: string[];
}

export interface ContactLabelsPayload {
  contactId: number;
}

export interface UpdateContactLabelsPayload {
  contactId: number;
  labels: string[];
}

export interface ContactConversationPayload {
  contactId: number;
}

export interface ContactConversationAPIResponse {
  payload: Conversation[];
}

export interface ContactSearchAPIResponse {
  payload: Contact[];
}

export interface CreateContactPayload {
  name: string;
  email?: string;
  phoneNumber?: string;
}

export interface CreateContactAPIResponse {
  payload: {
    contact: Contact;
  };
}

export interface CreateContactErrorResponse {
  message?: string;
}

export type ContactableInboxSlim = Pick<
  Inbox,
  'id' | 'avatarUrl' | 'channelId' | 'name' | 'channelType' | 'provider'
>;

export interface ContactableInbox {
  inbox: ContactableInboxSlim;
  sourceId: string;
}

export interface ContactableInboxesAPIResponse {
  payload: {
    inbox: ContactableInboxSlim;
    source_id: string;
  }[];
}
