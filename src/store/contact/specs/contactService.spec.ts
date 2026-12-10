import { ContactService } from '../contactService';
import { apiService } from '@/services/APIService';
import { mockContactLabelsResponse } from './contactMockData';

jest.mock('@sentry/react-native', () => ({
  captureException: jest.fn(),
}));

jest.mock('@/i18n', () => ({
  t: (key: string) => key,
}));

jest.mock('@/utils/toastUtils', () => ({
  showToast: jest.fn(),
}));

jest.mock('@/services/APIService', () => ({
  apiService: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('ContactService', () => {
  it('should get contact labels', async () => {
    (apiService.get as jest.Mock).mockResolvedValueOnce(mockContactLabelsResponse);

    const result = await ContactService.getContactLabels({ contactId: 1 });
    expect(apiService.get).toHaveBeenCalledWith('contacts/1/labels');
    expect(result).toEqual(mockContactLabelsResponse.data);
  });

  it('searches contacts by name, email or phone', async () => {
    const controller = new AbortController();
    (apiService.get as jest.Mock).mockResolvedValueOnce({
      data: { payload: [{ id: 2, name: 'Ana', phone_number: '+14155550142' }] },
    });

    const result = await ContactService.searchContacts('an', controller.signal);

    expect(apiService.get).toHaveBeenCalledWith('contacts/search', {
      params: { q: 'an', page: 1, sort: 'name' },
      signal: controller.signal,
    });
    expect(result).toEqual([{ id: 2, name: 'Ana', phoneNumber: '+14155550142' }]);
  });

  it('creates a contact and keeps 422 errors out of the global toast', async () => {
    (apiService.post as jest.Mock).mockResolvedValueOnce({
      data: { payload: { contact: { id: 3, name: 'New.lead', email: 'new.lead@cw.test' } } },
    });

    const result = await ContactService.createContact({
      name: 'New.lead',
      email: 'new.lead@cw.test',
    });

    expect(apiService.post).toHaveBeenCalledWith(
      'contacts',
      { name: 'New.lead', email: 'new.lead@cw.test', phone_number: undefined },
      { quietStatuses: [422] },
    );
    expect(result).toEqual({ id: 3, name: 'New.lead', email: 'new.lead@cw.test' });
  });

  it('fetches the inboxes that can reach a contact', async () => {
    (apiService.get as jest.Mock).mockResolvedValueOnce({
      data: {
        payload: [
          {
            inbox: { id: 7, name: 'Support', channel_type: 'Channel::Email' },
            source_id: 'ana@cw.test',
          },
        ],
      },
    });

    const result = await ContactService.getContactableInboxes(2);

    expect(apiService.get).toHaveBeenCalledWith('contacts/2/contactable_inboxes');
    expect(result).toEqual([
      { inbox: { id: 7, name: 'Support', channelType: 'Channel::Email' }, sourceId: 'ana@cw.test' },
    ]);
  });
});
