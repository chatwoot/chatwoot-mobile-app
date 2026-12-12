import { contactActions } from '../contactActions';
import { ContactService } from '../contactService';
import { contact, mockContactLabelsResponse } from './contactMockData';

jest.mock('@/i18n', () => ({
  t: (key: string) => key,
}));

jest.mock('@/utils/toastUtils', () => ({
  showToast: jest.fn(),
}));

jest.mock('../contactService', () => ({
  ContactService: {
    getContactLabels: jest.fn(),
    updateCustomAttributes: jest.fn(),
  },
}));

describe('contactActions', () => {
  it('should return the getContactLabels action', async () => {
    (ContactService.getContactLabels as jest.Mock).mockResolvedValue(mockContactLabelsResponse);
    const dispatch = jest.fn();
    const getState = jest.fn();
    const payload = { contactId: 1 };

    await contactActions.getContactLabels(payload)(dispatch, getState, undefined);
    expect(ContactService.getContactLabels).toHaveBeenCalledWith(payload);
  });

  it('dispatches updateCustomAttributes and returns updated contact', async () => {
    const updatedContact = { ...contact, customAttributes: { planTier: 'pro' } };
    (ContactService.updateCustomAttributes as jest.Mock).mockResolvedValueOnce(updatedContact);
    const dispatch = jest.fn();
    const getState = jest.fn();
    const payload = { contactId: 1, customAttributes: { plan_tier: 'pro' } };

    const result = await contactActions.updateCustomAttributes(payload)(
      dispatch,
      getState,
      undefined,
    );

    expect(ContactService.updateCustomAttributes).toHaveBeenCalledWith(payload);
    expect(result.payload).toEqual(updatedContact);
  });
});
