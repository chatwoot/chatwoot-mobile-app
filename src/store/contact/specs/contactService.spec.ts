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
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should get contact labels', async () => {
    (apiService.get as jest.Mock).mockResolvedValueOnce(mockContactLabelsResponse);

    const result = await ContactService.getContactLabels({ contactId: 1 });
    expect(apiService.get).toHaveBeenCalledWith('contacts/1/labels');
    expect(result).toEqual(mockContactLabelsResponse.data);
  });

  it('merges updated custom attributes with server values and transforms the contact', async () => {
    (apiService.get as jest.Mock).mockResolvedValueOnce({
      data: {
        payload: {
          id: 1,
          name: 'Leo Das',
          custom_attributes: {
            existing_key: 'keep',
            plan_tier: 'free',
          },
        },
      },
    });
    (apiService.put as jest.Mock).mockResolvedValueOnce({
      data: {
        payload: {
          id: 1,
          name: 'Leo Das',
          custom_attributes: {
            existing_key: 'keep',
            plan_tier: 'enterprise',
          },
        },
      },
    });

    const result = await ContactService.updateCustomAttributes({
      contactId: 1,
      customAttributes: { plan_tier: 'enterprise' },
    });

    expect(apiService.get).toHaveBeenCalledWith('contacts/1');
    expect(apiService.put).toHaveBeenCalledWith('contacts/1', {
      custom_attributes: {
        existing_key: 'keep',
        plan_tier: 'enterprise',
      },
    });
    expect(result.customAttributes).toEqual({
      existingKey: 'keep',
      planTier: 'enterprise',
    });
  });

  it('removes a custom attribute key when updated with null', async () => {
    (apiService.get as jest.Mock).mockResolvedValueOnce({
      data: {
        payload: {
          id: 1,
          custom_attributes: {
            existing_key: 'keep',
            plan_tier: 'enterprise',
          },
        },
      },
    });
    (apiService.put as jest.Mock).mockResolvedValueOnce({
      data: {
        payload: {
          id: 1,
          custom_attributes: {
            existing_key: 'keep',
          },
        },
      },
    });

    await ContactService.updateCustomAttributes({
      contactId: 1,
      customAttributes: { plan_tier: null },
    });

    expect(apiService.put).toHaveBeenCalledWith('contacts/1', {
      custom_attributes: {
        existing_key: 'keep',
      },
    });
  });
});
