// This slice is responsible for managing the contacts in the store. It is used to add, update, and remove contacts.
// Whenever there is a new conversation/notification, the contacts are added to the store.
// It also manages the availability status of the contacts
import { createSlice, createEntityAdapter, PayloadAction } from '@reduxjs/toolkit';
import { Contact } from '@/types/Contact';

export const contactAdapter = createEntityAdapter<Contact>();

const initialState = contactAdapter.getInitialState({});

const contactSlice = createSlice({
  name: 'contact',
  initialState,
  reducers: {
    contactNameSaved: (state, { payload }: PayloadAction<Contact>) => {
      const existing = state.entities[payload.id];
      if (existing) {
        existing.name = payload.name;
      } else {
        contactAdapter.addOne(state, payload);
      }
    },
    enrichContact: (
      state,
      { payload }: PayloadAction<{ contact: Contact; previousName: Contact['name'] }>,
    ) => {
      const { contact, previousName } = payload;
      const current = state.entities[contact.id];
      // A background lookup started when opening search can finish after a rename.
      if (!current) return;
      const name = current.name === previousName ? contact.name : current.name;
      contactAdapter.upsertOne(state, { ...contact, name });
    },
    clearAllContacts: contactAdapter.removeAll,
    addContacts: (state, action) => {
      const { contacts } = action.payload;
      contacts.map((contact: Contact) => {
        contactAdapter.upsertOne(state, contact);
        return contact.id;
      });
    },
    addContact: (state, action) => {
      const contact = action.payload as Contact;
      if (contact) {
        contactAdapter.upsertOne(state, contact);
      }
    },
    updateContact: (state, action) => {
      const contact = action.payload as Contact;
      if (contact) {
        contactAdapter.upsertOne(state, contact);
      }
    },
    updateContactsPresence: (state, action) => {
      const { contacts } = action.payload;
      Object.values(state.entities as Record<string, Contact>).forEach(entity => {
        const contactId = entity.id;
        const newAvailability = contacts[contactId] || 'offline';
        if (entity.availabilityStatus !== newAvailability) {
          entity.availabilityStatus = newAvailability;
        }
      });
    },
  },
});

export const {
  contactNameSaved,
  enrichContact,
  clearAllContacts,
  updateContact,
  addContacts,
  addContact,
  updateContactsPresence,
} = contactSlice.actions;

export default contactSlice.reducer;
