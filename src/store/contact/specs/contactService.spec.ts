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
});

it('puts only the name and uses the confirmed contact from Chatwoot', async () => {
  (apiService.put as jest.Mock).mockResolvedValueOnce({
    data: { payload: { id: 15, name: 'Alex', phone_number: '123' } },
  });
  const saved = await ContactService.updateName(15, 'Alex');
  expect(apiService.put).toHaveBeenCalledWith('contacts/15', { name: 'Alex' });
  expect(saved).toEqual({ id: 15, name: 'Alex', phoneNumber: '123' });
});

it.each([undefined, { id: 7, name: 'Alex' }, { id: 15, name: null }])(
  'rejects a malformed or mismatched contact response',
  async payload => {
    (apiService.put as jest.Mock).mockResolvedValueOnce({ data: { payload } });
    await expect(ContactService.updateName(15, 'Alex')).rejects.toThrow();
  },
);
