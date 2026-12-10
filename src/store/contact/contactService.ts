import { apiService, type AccountScopedRequestConfig } from '@/services/APIService';
import type { Contact } from '@/types';
import type {
  ContactableInbox,
  ContactableInboxesAPIResponse,
  ContactSearchAPIResponse,
  CreateContactAPIResponse,
  CreateContactPayload,
  ContactLabelsAPIResponse,
  ContactLabelsPayload,
  UpdateContactLabelsPayload,
  ContactConversationAPIResponse,
  ContactConversationPayload,
} from './contactTypes';
import { transformContact, transformConversation, transformInbox } from '@/utils/camelCaseKeys';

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

  static async searchContacts(query: string, signal?: AbortSignal): Promise<Contact[]> {
    const response = await apiService.get<ContactSearchAPIResponse>('contacts/search', {
      params: { q: query, page: 1, sort: 'name' },
      signal,
    });
    return response.data.payload.map(transformContact);
  }

  static async createContact(payload: CreateContactPayload): Promise<Contact> {
    const { name, email, phoneNumber } = payload;
    const config: AccountScopedRequestConfig = { quietStatuses: [422] };
    const response = await apiService.post<CreateContactAPIResponse>(
      'contacts',
      { name, email, phone_number: phoneNumber },
      config,
    );
    return transformContact(response.data.payload.contact);
  }

  static async getContactableInboxes(contactId: number): Promise<ContactableInbox[]> {
    const response = await apiService.get<ContactableInboxesAPIResponse>(
      `contacts/${contactId}/contactable_inboxes`,
    );
    return response.data.payload.map(({ inbox, source_id }) => ({
      inbox: transformInbox(inbox),
      sourceId: source_id,
    }));
  }
}
