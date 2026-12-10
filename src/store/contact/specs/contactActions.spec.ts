import { contactActions } from '../contactActions';
import { ContactService } from '../contactService';
import { mockContactLabelsResponse } from './contactMockData';

jest.mock('@/i18n', () => ({
  t: (key: string) => key,
}));

jest.mock('@/utils/toastUtils', () => ({
  showToast: jest.fn(),
}));

jest.mock('../contactService', () => ({
  ContactService: {
    getContactLabels: jest.fn(),
    createContact: jest.fn(),
    getContactableInboxes: jest.fn(),
  },
}));

const httpError = (status: number, data: unknown = {}) =>
  Object.assign(new Error('Request failed'), { response: { status, data } });

describe('contactActions', () => {
  it('should return the getContactLabels action', async () => {
    (ContactService.getContactLabels as jest.Mock).mockResolvedValue(mockContactLabelsResponse);
    const dispatch = jest.fn();
    const getState = jest.fn();
    const payload = { contactId: 1 };

    await contactActions.getContactLabels(payload)(dispatch, getState, undefined);
    expect(ContactService.getContactLabels).toHaveBeenCalledWith(payload);
  });

  it('adds a created contact to the store', async () => {
    const created = { id: 3, name: 'New.lead', email: 'new.lead@cw.test' };
    (ContactService.createContact as jest.Mock).mockResolvedValueOnce(created);
    const dispatch = jest.fn();

    const result = await contactActions.createContact({
      name: 'New.lead',
      email: 'new.lead@cw.test',
    })(dispatch, jest.fn(), undefined);

    expect(dispatch).toHaveBeenCalledWith({ type: 'contact/addContact', payload: created });
    expect(result.payload).toEqual(created);
  });

  it('returns the server message when a contact cannot be created', async () => {
    (ContactService.createContact as jest.Mock).mockRejectedValueOnce(
      httpError(422, { message: 'Email has already been taken' }),
    );

    const result = await contactActions.createContact({
      name: 'Ana',
      email: 'ana@cw.test',
    })(jest.fn(), jest.fn(), undefined);

    expect(contactActions.createContact.rejected.match(result)).toBe(true);
    expect(result.payload).toEqual({ message: 'Email has already been taken' });
  });

  it('reports the status when contactable inboxes cannot be loaded', async () => {
    (ContactService.getContactableInboxes as jest.Mock).mockRejectedValueOnce(httpError(404));

    const result = await contactActions.fetchContactableInboxes(9)(jest.fn(), jest.fn(), undefined);

    expect(result.payload).toEqual({ status: 404 });
  });
});
