import { Platform } from 'react-native';
import type { Asset } from 'react-native-image-picker';

import { EMAIL_REGEX, INBOX_TYPES } from '@/constants';
import type { Contact, NormalizedTemplate, TemplateFormState, TemplateSendParams } from '@/types';
import type { Inbox } from '@/types/Inbox';
import type { ContactableInbox, CreateContactPayload } from '@/store/contact/contactTypes';
import type {
  CreateConversationJSONPayload,
  CreateConversationPayload,
} from '@/store/conversation/conversationTypes';
import type {
  NewConversationDraft,
  NewConversationDraftContact,
} from '@/store/conversation/sendMessageSlice';
import { isAnEmailChannel, isATwilioWhatsAppChannel, isAWebWidgetInbox } from '@/utils/inboxUtils';
import { isTemplateComplete } from '@/utils/messageTemplateUtils';

export const MIN_CONTACT_SEARCH_LENGTH = 2;
export const CONTACT_SEARCH_DEBOUNCE_MS = 400;

const PHONE_E164_REGEX = /^\+[1-9]\d{1,14}$/;

const CHANNEL_PRIORITY: Record<string, number> = {
  [INBOX_TYPES.EMAIL]: 1,
  [INBOX_TYPES.WHATSAPP]: 2,
  [INBOX_TYPES.SMS]: 3,
  [INBOX_TYPES.TWILIO]: 4,
  [INBOX_TYPES.WEB]: 5,
  [INBOX_TYPES.API]: 6,
};

export type NewConversationInbox = Inbox & { sourceId: string };

export type ComposeMode = 'email' | 'template' | 'text';

export type NewConversationForm = {
  contact: NewConversationDraftContact | null;
  inbox: NewConversationInbox | null;
  subject: string;
  ccEmails: string;
  bccEmails: string;
  message: string;
  attachments: Asset[];
  template: NormalizedTemplate | null;
  templateState: TemplateFormState;
};

export const getTemplateKey = (template: NormalizedTemplate) =>
  `${template.platform}-${template.id}`;

export const filterReachableContacts = (contacts: Contact[]) =>
  contacts.filter(contact => contact.email || contact.phoneNumber);

const nameFromEmail = (email: string) => {
  const localPart = email.split('@')[0];
  return localPart.charAt(0).toUpperCase() + localPart.slice(1);
};

export const getCreatableContact = (input: string): CreateContactPayload | null => {
  const value = input.trim();
  if (value.startsWith('+')) {
    return PHONE_E164_REGEX.test(value) ? { name: value.slice(1), phoneNumber: value } : null;
  }
  return EMAIL_REGEX.test(value) ? { name: nameFromEmail(value), email: value } : null;
};

export const toDraftContact = (contact: Contact): NewConversationDraftContact => ({
  id: contact.id,
  name: contact.name,
  email: contact.email,
  phoneNumber: contact.phoneNumber,
  thumbnail: contact.thumbnail,
});

const compareInboxes = (a: NewConversationInbox, b: NewConversationInbox) => {
  const priorityA = CHANNEL_PRIORITY[a.channelType] ?? 999;
  const priorityB = CHANNEL_PRIORITY[b.channelType] ?? 999;
  if (priorityA !== priorityB) return priorityA - priorityB;
  return (a.name || '').localeCompare(b.name || '');
};

export const buildInboxOptions = (
  contactableInboxes: ContactableInbox[],
  inboxes: Inbox[],
): NewConversationInbox[] =>
  contactableInboxes
    .map(({ inbox, sourceId }) => {
      const storedInbox = inboxes.find(item => item.id === inbox.id);
      const details = storedInbox ?? { phoneNumber: '', medium: '' };
      return { ...details, ...inbox, sourceId };
    })
    .sort(compareInboxes);

export const getInboxAddress = (inbox: Inbox) => {
  if (inbox.channelType === INBOX_TYPES.EMAIL) return inbox.email ?? '';
  if (inbox.channelType === INBOX_TYPES.TWILIO || inbox.channelType === INBOX_TYPES.WHATSAPP) {
    return inbox.phoneNumber ?? '';
  }
  return '';
};

export const getComposeMode = (inbox: Inbox): ComposeMode => {
  if (isAnEmailChannel(inbox)) return 'email';
  if (inbox.channelType === INBOX_TYPES.WHATSAPP || isATwilioWhatsAppChannel(inbox)) {
    return 'template';
  }
  return 'text';
};

export const canAttachFiles = (inbox: Inbox) => isAnEmailChannel(inbox) || isAWebWidgetInbox(inbox);

export const canSendNewConversation = (form: NewConversationForm) => {
  const { contact, inbox, message, subject, template, templateState } = form;
  if (!contact || !inbox) return false;
  const mode = getComposeMode(inbox);
  if (mode === 'template') {
    return template !== null && isTemplateComplete(template, templateState);
  }
  if (!message.trim()) return false;
  return mode !== 'email' || subject.trim().length > 0;
};

export type InboxSwitchLoss = { template: boolean; attachments: boolean };

export const getInboxSwitchLoss = (
  form: NewConversationForm,
  nextInboxId: number,
): InboxSwitchLoss => {
  if (!form.inbox || form.inbox.id === nextInboxId) {
    return { template: false, attachments: false };
  }
  return { template: form.template !== null, attachments: form.attachments.length > 0 };
};

const hasTemplateValues = ({
  bodyValues,
  headerValues,
  mediaUrl,
  mediaName,
  buttonValues,
}: TemplateFormState) =>
  Object.values(bodyValues).some(Boolean) ||
  Object.values(headerValues).some(Boolean) ||
  Boolean(mediaUrl) ||
  Boolean(mediaName) ||
  Object.values(buttonValues).some(Boolean);

export const needsInboxSwitchConfirmation = (form: NewConversationForm, nextInboxId: number) => {
  const loss = getInboxSwitchLoss(form, nextInboxId);
  return loss.attachments || (loss.template && hasTemplateValues(form.templateState));
};

export const hasNewConversationContent = (form: NewConversationForm, isContactPrefilled = false) =>
  Boolean(
    (form.contact && !isContactPrefilled) ||
      form.message.trim() ||
      form.subject.trim() ||
      form.ccEmails.trim() ||
      form.bccEmails.trim() ||
      form.template ||
      form.attachments.length > 0,
  );

export const toNewConversationDraft = (form: NewConversationForm): NewConversationDraft => ({
  contact: form.contact,
  inboxId: form.inbox?.id ?? null,
  subject: form.subject,
  ccEmails: form.ccEmails,
  bccEmails: form.bccEmails,
  message: form.message,
  templateKey: form.template ? getTemplateKey(form.template) : null,
  templateState: form.template ? form.templateState : null,
});

export const getDraftForEntry = (
  draft: NewConversationDraft | null,
  entryContactId: number | undefined,
) => {
  if (!draft) return null;
  if (entryContactId !== undefined && draft.contact?.id !== entryContactId) return null;
  return draft;
};

type CreateConversationInput = {
  contactId: number;
  inbox: NewConversationInbox;
  assigneeId: number;
  message: string;
  subject?: string;
  ccEmails?: string;
  bccEmails?: string;
  attachments?: Asset[];
  templateParams?: TemplateSendParams;
};

const buildJSONBody = (input: CreateConversationInput): CreateConversationJSONPayload => {
  const { contactId, inbox, assigneeId, message, subject, ccEmails, bccEmails, templateParams } =
    input;
  return {
    inbox_id: inbox.id,
    contact_id: contactId,
    source_id: inbox.sourceId,
    assignee_id: assigneeId,
    message: {
      content: message,
      ...(ccEmails ? { cc_emails: ccEmails } : {}),
      ...(bccEmails ? { bcc_emails: bccEmails } : {}),
      ...(templateParams ? { template_params: templateParams } : {}),
    },
    ...(subject ? { additional_attributes: { mail_subject: subject } } : {}),
  };
};

const buildMultipartBody = (input: CreateConversationInput, attachments: Asset[]) => {
  const { contactId, inbox, assigneeId, message, subject, ccEmails, bccEmails } = input;
  const body = new FormData();
  body.append('message[content]', message);
  if (ccEmails) body.append('message[cc_emails]', ccEmails);
  if (bccEmails) body.append('message[bcc_emails]', bccEmails);
  attachments.forEach(attachment => {
    body.append('message[attachments][]', {
      uri: attachment.uri ?? '',
      name: attachment.fileName ?? '',
      type: attachment.type ?? '',
    });
  });
  body.append('inbox_id', String(inbox.id));
  body.append('contact_id', String(contactId));
  body.append('source_id', inbox.sourceId);
  if (subject) body.append('additional_attributes[mail_subject]', subject);
  body.append('assignee_id', String(assigneeId));
  return body;
};

export const buildCreateConversationPayload = (
  input: CreateConversationInput,
): CreateConversationPayload => {
  const attachments = input.attachments ?? [];
  if (attachments.length === 0) {
    return { body: buildJSONBody(input), contentType: 'application/json' };
  }
  return {
    body: buildMultipartBody(input, attachments),
    contentType: (Platform.OS === 'ios' && attachments[0].type) || 'multipart/form-data',
  };
};
