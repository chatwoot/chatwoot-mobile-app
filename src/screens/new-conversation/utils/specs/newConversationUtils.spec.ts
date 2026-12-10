import { Platform } from 'react-native';
import type { Asset } from 'react-native-image-picker';

import type { Contact, NormalizedTemplate } from '@/types';
import type { Inbox } from '@/types/Inbox';
import type { NewConversationDraft } from '@/store/conversation/sendMessageSlice';
import { createEmptyFormState } from '@/utils/messageTemplateUtils';

import {
  type NewConversationForm,
  type NewConversationInbox,
  buildCreateConversationPayload,
  buildInboxOptions,
  canAttachFiles,
  canSendNewConversation,
  filterReachableContacts,
  getComposeMode,
  getCreatableContact,
  getDraftForEntry,
  getInboxSwitchLoss,
  getInboxAddress,
  hasNewConversationContent,
  needsInboxSwitchConfirmation,
  toNewConversationDraft,
} from '../newConversationUtils';

const buildInbox = (overrides: Partial<Inbox>): Inbox => ({
  id: 1,
  avatarUrl: '',
  channelId: 1,
  name: 'Inbox',
  channelType: 'Channel::Api',
  phoneNumber: '',
  medium: '',
  ...overrides,
});

const withSource = (inbox: Inbox): NewConversationInbox => ({ ...inbox, sourceId: 'source-1' });

const contact = { id: 4, name: 'Ana', email: 'ana@cw.test', phoneNumber: null, thumbnail: null };

const template: NormalizedTemplate = {
  id: 'order_followup',
  name: 'order_followup',
  platform: 'whatsapp',
  language: 'en',
  category: 'UTILITY',
  body: 'Hi {{1}}',
  variables: ['1'],
};

const buildForm = (overrides: Partial<NewConversationForm>): NewConversationForm => ({
  contact,
  inbox: withSource(buildInbox({})),
  subject: '',
  ccEmails: '',
  bccEmails: '',
  message: '',
  attachments: [],
  template: null,
  templateState: createEmptyFormState(),
  ...overrides,
});

describe('getCreatableContact', () => {
  it('creates a contact from an email, named after its local part', () => {
    expect(getCreatableContact(' new.lead@cw.test ')).toEqual({
      name: 'New.lead',
      email: 'new.lead@cw.test',
    });
  });

  it('creates a contact from an E.164 phone number', () => {
    expect(getCreatableContact('+15555550101')).toEqual({
      name: '15555550101',
      phoneNumber: '+15555550101',
    });
  });

  it('rejects other input', () => {
    expect(getCreatableContact('ana')).toBeNull();
    expect(getCreatableContact('+1 555 0101')).toBeNull();
  });
});

describe('filterReachableContacts', () => {
  it('keeps contacts with an email or phone number', () => {
    const contacts = [
      { id: 1, email: 'a@cw.test', phoneNumber: null },
      { id: 2, email: null, phoneNumber: '+15555550101' },
      { id: 3, email: null, phoneNumber: null },
    ] as Contact[];
    expect(filterReachableContacts(contacts).map(({ id }) => id)).toEqual([1, 2]);
  });
});

describe('buildInboxOptions', () => {
  it('merges stored inbox details and orders by channel, then name', () => {
    const stored = [
      buildInbox({ id: 2, name: 'Mail', channelType: 'Channel::Email', email: 'help@cw.test' }),
      buildInbox({ id: 3, name: 'WA', channelType: 'Channel::Whatsapp', phoneNumber: '+1555' }),
    ];
    const options = buildInboxOptions(
      [
        {
          inbox: { id: 9, name: 'Zeta', channelType: 'Channel::Telegram' } as Inbox,
          sourceId: 'a',
        },
        { inbox: { id: 4, name: 'B API', channelType: 'Channel::Api' } as Inbox, sourceId: 'b' },
        { inbox: { id: 3, name: 'WA', channelType: 'Channel::Whatsapp' } as Inbox, sourceId: 'c' },
        { inbox: { id: 2, name: 'Mail', channelType: 'Channel::Email' } as Inbox, sourceId: 'd' },
      ],
      stored,
    );

    expect(options.map(({ id }) => id)).toEqual([2, 3, 4, 9]);
    expect(options[0]).toMatchObject({ email: 'help@cw.test', sourceId: 'd' });
    expect(options[2]).toMatchObject({ phoneNumber: '', medium: '', sourceId: 'b' });
  });
});

describe('inbox capabilities', () => {
  const email = buildInbox({ channelType: 'Channel::Email', email: 'help@cw.test' });
  const whatsapp = buildInbox({ channelType: 'Channel::Whatsapp', phoneNumber: '+1555' });
  const twilioWhatsApp = buildInbox({ channelType: 'Channel::TwilioSms', medium: 'whatsapp' });
  const twilioSms = buildInbox({ channelType: 'Channel::TwilioSms', medium: 'sms' });
  const website = buildInbox({ channelType: 'Channel::WebWidget' });

  it('picks the compose mode for the channel', () => {
    expect(getComposeMode(email)).toBe('email');
    expect(getComposeMode(whatsapp)).toBe('template');
    expect(getComposeMode(twilioWhatsApp)).toBe('template');
    expect(getComposeMode(twilioSms)).toBe('text');
    expect(getComposeMode(website)).toBe('text');
  });

  it('allows attachments on email and website inboxes only', () => {
    expect(canAttachFiles(email)).toBe(true);
    expect(canAttachFiles(website)).toBe(true);
    expect(canAttachFiles(twilioSms)).toBe(false);
    expect(canAttachFiles(buildInbox({}))).toBe(false);
  });

  it('shows the address the inbox sends from', () => {
    expect(getInboxAddress(email)).toBe('help@cw.test');
    expect(getInboxAddress(whatsapp)).toBe('+1555');
    expect(getInboxAddress(website)).toBe('');
  });
});

describe('canSendNewConversation', () => {
  it('needs a contact, an inbox and a message', () => {
    expect(canSendNewConversation(buildForm({ message: 'Hi' }))).toBe(true);
    expect(canSendNewConversation(buildForm({ message: '  ' }))).toBe(false);
    expect(canSendNewConversation(buildForm({ message: 'Hi', contact: null }))).toBe(false);
    expect(canSendNewConversation(buildForm({ message: 'Hi', inbox: null }))).toBe(false);
  });

  it('needs a subject for email', () => {
    const inbox = withSource(buildInbox({ channelType: 'Channel::Email' }));
    expect(canSendNewConversation(buildForm({ inbox, message: 'Hi' }))).toBe(false);
    expect(canSendNewConversation(buildForm({ inbox, message: 'Hi', subject: 'Order' }))).toBe(
      true,
    );
  });

  it('needs a complete template for WhatsApp', () => {
    const inbox = withSource(buildInbox({ channelType: 'Channel::Whatsapp' }));
    expect(canSendNewConversation(buildForm({ inbox, message: 'Hi' }))).toBe(false);
    expect(canSendNewConversation(buildForm({ inbox, template }))).toBe(false);
    const templateState = { ...createEmptyFormState(), bodyValues: { 1: 'Ana' } };
    expect(canSendNewConversation(buildForm({ inbox, template, templateState }))).toBe(true);
  });
});

describe('drafts', () => {
  it('treats a selected contact or typed text as content', () => {
    expect(hasNewConversationContent(buildForm({ contact: null }))).toBe(false);
    expect(hasNewConversationContent(buildForm({}))).toBe(true);
    expect(hasNewConversationContent(buildForm({ contact: null, message: 'Hi' }))).toBe(true);
  });

  it('ignores a contact prefilled from contact details', () => {
    expect(hasNewConversationContent(buildForm({}), true)).toBe(false);
    expect(hasNewConversationContent(buildForm({ message: 'Hi' }), true)).toBe(true);
  });

  it('saves everything except attachments', () => {
    const form = buildForm({
      subject: 'Order',
      message: 'Hi',
      attachments: [{ uri: 'file://a.pdf' } as Asset],
    });
    expect(toNewConversationDraft(form)).toEqual({
      contact,
      inboxId: 1,
      subject: 'Order',
      ccEmails: '',
      bccEmails: '',
      message: 'Hi',
      templateKey: null,
      templateState: null,
    });
  });

  it('keeps the chosen template and its values', () => {
    const templateState = { ...createEmptyFormState(), bodyValues: { 1: 'Ana' } };
    expect(toNewConversationDraft(buildForm({ template, templateState }))).toMatchObject({
      templateKey: 'whatsapp-order_followup',
      templateState,
    });
  });

  it('restores a draft for the list entry, or for the same contact only', () => {
    const draft = toNewConversationDraft(buildForm({ message: 'Hi' })) as NewConversationDraft;
    expect(getDraftForEntry(draft, undefined)).toBe(draft);
    expect(getDraftForEntry(draft, 4)).toBe(draft);
    expect(getDraftForEntry(draft, 5)).toBeNull();
    expect(getDraftForEntry(null, undefined)).toBeNull();
  });
});

describe('buildCreateConversationPayload', () => {
  const inbox = withSource(buildInbox({ id: 7, channelType: 'Channel::Email' }));

  it('sends JSON without attachments', () => {
    expect(
      buildCreateConversationPayload({
        contactId: 4,
        inbox,
        assigneeId: 3,
        message: 'Hi',
        subject: 'Order',
        ccEmails: 'cc@cw.test',
        bccEmails: '',
      }),
    ).toEqual({
      contentType: 'application/json',
      body: {
        inbox_id: 7,
        contact_id: 4,
        source_id: 'source-1',
        assignee_id: 3,
        message: { content: 'Hi', cc_emails: 'cc@cw.test' },
        additional_attributes: { mail_subject: 'Order' },
      },
    });
  });

  it('sends template params as JSON', () => {
    const templateParams = { name: 'order_followup', language: 'en', processed_params: {} };
    const { body } = buildCreateConversationPayload({
      contactId: 4,
      inbox,
      assigneeId: 3,
      message: 'Hi Ana',
      templateParams,
    });
    expect(body).toMatchObject({ message: { content: 'Hi Ana', template_params: templateParams } });
  });

  it('sends every attachment as multipart', () => {
    const attachments = [
      { uri: 'file://a.pdf', fileName: 'a.pdf', type: 'application/pdf' },
      { uri: 'file://b.png', fileName: 'b.png', type: 'image/png' },
    ] as Asset[];
    const { body, contentType } = buildCreateConversationPayload({
      contactId: 4,
      inbox,
      assigneeId: 3,
      message: 'Hi',
      subject: 'Order',
      attachments,
    });

    expect(body).toBeInstanceOf(FormData);
    const parts = (body as FormData).getAll('message[attachments][]');
    expect(parts).toHaveLength(2);
    expect((body as FormData).getAll('additional_attributes[mail_subject]')).toEqual(['Order']);
    expect(contentType).toBe(Platform.OS === 'ios' ? 'application/pdf' : 'multipart/form-data');
  });
});

describe('switching inbox', () => {
  const whatsapp = withSource(buildInbox({ id: 7, channelType: 'Channel::Whatsapp' }));

  it('reports nothing lost when no inbox is chosen yet or the inbox is the same', () => {
    expect(getInboxSwitchLoss(buildForm({ inbox: null }), 8)).toEqual({
      template: false,
      attachments: false,
    });
    expect(getInboxSwitchLoss(buildForm({ inbox: whatsapp, template }), 7)).toEqual({
      template: false,
      attachments: false,
    });
  });

  it('reports a selected template and attached files', () => {
    const form = buildForm({
      inbox: whatsapp,
      template,
      attachments: [{ uri: 'file://a.pdf' } as Asset],
    });
    expect(getInboxSwitchLoss(form, 8)).toEqual({ template: true, attachments: true });
  });

  it('asks only when template values or attachments would be dropped', () => {
    expect(needsInboxSwitchConfirmation(buildForm({ inbox: whatsapp, template }), 8)).toBe(false);
    const templateState = { ...createEmptyFormState(), bodyValues: { 1: 'Ana' } };
    expect(
      needsInboxSwitchConfirmation(buildForm({ inbox: whatsapp, template, templateState }), 8),
    ).toBe(true);
    const headerState = { ...createEmptyFormState(), headerValues: { name: 'Ana' } };
    expect(
      needsInboxSwitchConfirmation(
        buildForm({ inbox: whatsapp, template, templateState: headerState }),
        8,
      ),
    ).toBe(true);
    expect(
      needsInboxSwitchConfirmation(
        buildForm({ inbox: whatsapp, attachments: [{ uri: 'file://a.pdf' } as Asset] }),
        8,
      ),
    ).toBe(true);
    expect(needsInboxSwitchConfirmation(buildForm({ inbox: whatsapp, message: 'Hi' }), 8)).toBe(
      false,
    );
  });
});
