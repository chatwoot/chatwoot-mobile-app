import { createAsyncThunk } from '@reduxjs/toolkit';
import type { Contact } from '@/types';
import { ContactService } from './contactService';

import { ContactLabelsPayload, UpdateContactCustomAttributesPayload } from './contactTypes';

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

  updateCustomAttributes: createAsyncThunk<Contact, UpdateContactCustomAttributesPayload>(
    'contact/updateCustomAttributes',
    async (payload, { rejectWithValue }) => {
      try {
        return await ContactService.updateCustomAttributes(payload);
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        return rejectWithValue(message);
      }
    },
  ),
};
