import { apiService } from '@/services/APIService';
import type {
  ContactAPIResponse,
  ContactLabelsAPIResponse,
  ContactLabelsPayload,
  UpdateContactCustomAttributesPayload,
  UpdateContactLabelsPayload,
  ContactConversationAPIResponse,
  ContactConversationPayload,
} from './contactTypes';
import type { Contact } from '@/types';
import { transformContact, transformConversation } from '@/utils/camelCaseKeys';

export class ContactService {
  static async getContactLabels(payload: ContactLabelsPayload) {
    const { contactId } = payload;
    const response = await apiService.get<ContactLabelsAPIResponse>(`contacts/${contactId}/labels`);
    return response.data;
  }

  static async updateContactLabels(
    payload: UpdateContactLabelsPayload,
  ): Promise<ContactLabelsAPIResponse> {
    const { contactId, labels } = payload;
    const response = await apiService.post<ContactLabelsAPIResponse>(
      `contacts/${contactId}/labels`,
      { labels },
    );
    return response.data;
  }

  static async getContactConversations(
    payload: ContactConversationPayload,
  ): Promise<ContactConversationAPIResponse> {
    const { contactId } = payload;
    const response = await apiService.get<ContactConversationAPIResponse>(
      `contacts/${contactId}/conversations`,
    );
    const transformedResponse = response.data.payload.map(transformConversation);
    return {
      payload: transformedResponse,
    };
  }

  // The endpoint replaces the whole hash, and the store holds camelCased keys that
  // cannot be mapped back reliably, so the new values are merged into the server's copy.
  static async updateCustomAttributes(
    payload: UpdateContactCustomAttributesPayload,
  ): Promise<Contact> {
    const { contactId, customAttributes } = payload;
    const { data: currentContact } = await apiService.get<ContactAPIResponse>(
      `contacts/${contactId}`,
    );
    const mergedAttributes: Record<string, unknown> = {
      ...(currentContact.payload?.custom_attributes ?? {}),
    };
    Object.entries(customAttributes).forEach(([key, value]) => {
      if (value === null || value === undefined) {
        delete mergedAttributes[key];
      } else {
        mergedAttributes[key] = value;
      }
    });
    const response = await apiService.put<ContactAPIResponse>(`contacts/${contactId}`, {
      custom_attributes: mergedAttributes,
    });
    return transformContact(response.data.payload);
  }
}
