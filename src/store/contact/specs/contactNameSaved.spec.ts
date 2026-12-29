import contactReducer, { addContact, contactNameSaved, enrichContact } from '../contactSlice';
import conversationReducer, { addConversation } from '../../conversation/conversationSlice';
import searchReducer from '../../search/searchSlice';
import { conversation } from '../../conversation/specs/conversationMockData';
import { contact } from './contactMockData';

it('renames only the matching contact across cached chats and search results', () => {
  const other = { ...contact, id: contact.id + 1 };
  const chat = { ...conversation, meta: { ...conversation.meta, sender: contact } };
  const unrelated = { ...chat, id: chat.id + 1, meta: { ...chat.meta, sender: other } };
  const action = contactNameSaved({ ...contact, name: 'New name', phoneNumber: null });
  const contacts = contactReducer(undefined, addContact(contact));
  expect(contactReducer(contacts, action).entities[contact.id]).toEqual({
    ...contact,
    name: 'New name',
  });
  let chats = conversationReducer(undefined, addConversation(chat));
  chats = conversationReducer(chats, addConversation(unrelated));
  const updated = conversationReducer(chats, action);
  expect(updated.entities[chat.id]?.meta.sender.name).toBe('New name');
  expect(updated.entities[unrelated.id]).toBe(chats.entities[unrelated.id]);
  const search = searchReducer(undefined, { type: 'init' });
  const { sections } = searchReducer(
    {
      ...search,
      sections: {
        ...search.sections,
        contacts: { ...search.sections.contacts, items: [contact, other] },
        conversations: { ...search.sections.conversations, items: [chat, unrelated] },
      },
    },
    action,
  );
  expect(sections.contacts.items).toEqual([{ ...contact, name: 'New name' }, other]);
  expect(sections.conversations.items[0]).toMatchObject({ meta: { sender: { name: 'New name' } } });
  expect(sections.conversations.items[1]).toEqual(unrelated);
});

it('keeps a saved name if an earlier contact lookup finishes late', () => {
  const contacts = contactReducer(undefined, addContact(contact));
  const saved = contactReducer(contacts, contactNameSaved({ ...contact, name: 'Updated' }));
  const enriched = contactReducer(
    saved,
    enrichContact({
      previousName: contact.name,
      contact: { ...contact, email: 'test@example.test' },
    }),
  );
  expect(enriched.entities[contact.id]).toMatchObject({
    name: 'Updated',
    email: 'test@example.test',
  });
});
