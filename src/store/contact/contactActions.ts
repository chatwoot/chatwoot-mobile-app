import { createAsyncThunk } from '@reduxjs/toolkit';
import type { AxiosError } from 'axios';
import type { Contact } from '@/types';
import { ContactService } from './contactService';
import { addContact } from './contactSlice';

import type {
  ContactableInbox,
  ContactLabelsPayload,
  CreateContactErrorResponse,
  CreateContactPayload,
} from './contactTypes';

export const contactActions = {
  getContactLabels: createAsyncThunk<
    {
      contactId: number;
      labels: string[];
    },
    ContactLabelsPayload
  >('contact/getContactLabels', async (payload, { rejectWithValue }) => {
    try {
      const response = await ContactService.getContactLabels(payload);
      const { payload: labels } = response;
      return { contactId: payload.contactId, labels };
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      return rejectWithValue(message);
    }
  }),
  searchContacts: createAsyncThunk<Contact[], string>(
    'contact/searchContacts',
    async (query, { signal }) => ContactService.searchContacts(query, signal),
  ),
  createContact: createAsyncThunk<
    Contact,
    CreateContactPayload,
    { rejectValue: CreateContactErrorResponse }
  >('contact/createContact', async (payload, { dispatch, rejectWithValue }) => {
    try {
      const contact = await ContactService.createContact(payload);
      dispatch(addContact(contact));
      return contact;
    } catch (error) {
      const { response } = error as AxiosError<CreateContactErrorResponse>;
      if (response?.status !== 422) {
        throw error;
      }
      return rejectWithValue(response.data);
    }
  }),
  fetchContactableInboxes: createAsyncThunk<
    ContactableInbox[],
    number,
    { rejectValue: { status: number } }
  >('contact/fetchContactableInboxes', async (contactId, { rejectWithValue }) => {
    try {
      return await ContactService.getContactableInboxes(contactId);
    } catch (error) {
      const { response } = error as AxiosError;
      if (!response) {
        throw error;
      }
      return rejectWithValue({ status: response.status });
    }
  }),
};
