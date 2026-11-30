import { Conversation } from '@/types';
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

export interface UpdateContactCustomAttributesPayload {
  contactId: number;
  customAttributes: Record<string, unknown>;
}

export interface ContactAPIResponse {
  payload: {
    custom_attributes?: Record<string, unknown>;
    [key: string]: unknown;
  };
}
