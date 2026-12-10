import { type SetStateAction, useEffect, useMemo } from 'react';
import type { Asset } from 'react-native-image-picker';

import { useAppDispatch, useAppSelector } from '@/hooks';
import i18n from '@/i18n';
import type { Contact, NormalizedTemplate, TemplateFormState } from '@/types';
import { selectUserId } from '@/store/auth/authSelectors';
import { contactActions } from '@/store/contact/contactActions';
import type { CreateContactPayload } from '@/store/contact/contactTypes';
import { conversationActions } from '@/store/conversation/conversationActions';
import { setNewConversationDraft } from '@/store/conversation/sendMessageSlice';
import { inboxActions } from '@/store/inbox/inboxActions';
import { selectAllInboxes } from '@/store/inbox/inboxSelectors';
import {
  buildTemplateSendPayload,
  createEmptyFormState,
  getTemplatesForInbox,
} from '@/utils/messageTemplateUtils';
import { showToast } from '@/utils/toastUtils';

import {
  type ComposeSessionPatch,
  type ComposeSessionState,
  resolveAction,
} from './NewConversationSession';
import {
  CONTACT_SEARCH_DEBOUNCE_MS,
  MIN_CONTACT_SEARCH_LENGTH,
  type NewConversationForm,
  type NewConversationInbox,
  buildCreateConversationPayload,
  buildInboxOptions,
  canSendNewConversation,
  filterReachableContacts,
  getComposeMode,
  getTemplateKey,
  hasNewConversationContent,
  toDraftContact,
  toNewConversationDraft,
} from './utils/newConversationUtils';

const resetContactDependents = (): Partial<ComposeSessionState> => ({
  contactableInboxes: null,
  inboxLoadFailed: false,
  inboxId: null,
  isChangingInbox: false,
  templateKey: null,
  templateState: createEmptyFormState(),
  attachments: [],
});

export const useNewConversation = (
  session: ComposeSessionState,
  update: (patch: ComposeSessionPatch) => void,
) => {
  const dispatch = useAppDispatch();
  const userId = useAppSelector(selectUserId);
  const inboxes = useAppSelector(selectAllInboxes);
  const { entryContactId, restoredDraft, contact, query, inboxId, templateKey, isSending } =
    session;
  const contactId = contact?.id;
  const contactableInboxes = session.contactableInboxes;

  useEffect(() => {
    dispatch(inboxActions.fetchInboxes());
  }, [dispatch]);

  useEffect(() => {
    if (contactId === undefined || contactableInboxes !== null) return;
    let active = true;
    const request = dispatch(contactActions.fetchContactableInboxes(contactId));
    request.then(result => {
      if (!active) return;
      if (contactActions.fetchContactableInboxes.fulfilled.match(result)) {
        update({ contactableInboxes: result.payload });
      } else if (result.payload?.status === 404) {
        update({ contact: null });
      } else {
        update({ inboxLoadFailed: true });
      }
    });
    return () => {
      active = false;
      request.abort();
    };
  }, [contactId, contactableInboxes, session.inboxRequestKey, dispatch, update]);

  useEffect(() => {
    const trimmed = query.trim();
    if (contactId !== undefined || trimmed.length < MIN_CONTACT_SEARCH_LENGTH) return;
    let active = true;
    let request: { abort: () => void } | undefined;
    const timer = setTimeout(() => {
      const pending = dispatch(contactActions.searchContacts(trimmed));
      request = pending;
      pending.then(result => {
        if (!active) return;
        update({
          results: contactActions.searchContacts.fulfilled.match(result)
            ? filterReachableContacts(result.payload)
            : [],
          searchStatus: 'done',
        });
      });
    }, CONTACT_SEARCH_DEBOUNCE_MS);
    return () => {
      active = false;
      clearTimeout(timer);
      request?.abort();
    };
  }, [query, contactId, dispatch, update]);

  const inboxOptions = useMemo(
    () => (contactableInboxes ? buildInboxOptions(contactableInboxes, inboxes) : []),
    [contactableInboxes, inboxes],
  );
  const inbox: NewConversationInbox | null =
    inboxOptions.find(option => option.id === inboxId) ?? null;
  const templates = useMemo(() => (inbox ? getTemplatesForInbox(inbox) : []), [inbox]);
  const template = templates.find(item => getTemplateKey(item) === templateKey) ?? null;

  const form: NewConversationForm = {
    contact,
    inbox,
    subject: session.subject,
    ccEmails: session.ccEmails,
    bccEmails: session.bccEmails,
    message: session.message,
    attachments: session.attachments,
    template,
    templateState: session.templateState,
  };

  const isLoadingInboxes =
    contact !== null && contactableInboxes === null && !session.inboxLoadFailed;
  const isPickingInbox = contact !== null && (inbox === null || session.isChangingInbox);
  const canSend = canSendNewConversation(form) && !isSending;
  const hasContent = hasNewConversationContent(form, entryContactId !== undefined);

  const changeQuery = (text: string) => {
    update({
      query: text,
      searchStatus: text.trim().length >= MIN_CONTACT_SEARCH_LENGTH ? 'loading' : 'idle',
    });
  };

  const selectContact = (selected: Contact) => {
    update({
      ...resetContactDependents(),
      contact: toDraftContact(selected),
      query: '',
      results: [],
      searchStatus: 'idle',
    });
  };

  const createContact = async (payload: CreateContactPayload) => {
    update({ isCreatingContact: true });
    const result = await dispatch(contactActions.createContact(payload));
    update({ isCreatingContact: false });
    if (contactActions.createContact.fulfilled.match(result)) {
      selectContact(result.payload);
    } else if (result.payload) {
      showToast({
        message: result.payload.message || i18n.t('NEW_CONVERSATION.CREATE_CONTACT_ERROR'),
      });
    }
  };

  const removeContact = () => {
    if (entryContactId !== undefined) return;
    update({ ...resetContactDependents(), contact: null });
  };

  const retryInboxes = () => {
    update(state => ({ inboxLoadFailed: false, inboxRequestKey: state.inboxRequestKey + 1 }));
  };

  const selectInbox = (selected: NewConversationInbox) => {
    update(state =>
      selected.id !== state.inboxId
        ? {
            inboxId: selected.id,
            templateKey: null,
            templateState: createEmptyFormState(),
            attachments: [],
            isChangingInbox: false,
          }
        : { isChangingInbox: false },
    );
  };

  const selectTemplate = (selected: NormalizedTemplate) => {
    update({ templateKey: getTemplateKey(selected), templateState: createEmptyFormState() });
  };

  const setTemplateState = (action: SetStateAction<TemplateFormState>) => {
    update(state => ({ templateState: resolveAction(action, state.templateState) }));
  };

  const addAttachments = (assets: Asset[]) => {
    update(state => ({ attachments: [...state.attachments, ...assets] }));
  };

  const removeAttachment = (index: number) => {
    update(state => ({
      attachments: state.attachments.filter((_, position) => position !== index),
    }));
  };

  const saveDraft = () => {
    dispatch(setNewConversationDraft(toNewConversationDraft(form)));
  };

  const discardDraft = () => {
    if (restoredDraft) dispatch(setNewConversationDraft(null));
  };

  const send = async () => {
    if (!canSend || !contact || !inbox || userId === undefined) return null;
    const content =
      getComposeMode(inbox) === 'template' && template
        ? buildTemplateSendPayload(template, session.templateState)
        : { message: session.message, templateParams: undefined };
    const isEmail = getComposeMode(inbox) === 'email';
    update({ isSending: true });
    const result = await dispatch(
      conversationActions.createConversation(
        buildCreateConversationPayload({
          contactId: contact.id,
          inbox,
          assigneeId: userId,
          message: content.message,
          templateParams: content.templateParams,
          subject: isEmail ? session.subject.trim() : undefined,
          ccEmails: isEmail ? session.ccEmails.trim() : undefined,
          bccEmails: isEmail ? session.bccEmails.trim() : undefined,
          attachments: session.attachments,
        }),
      ),
    );
    if (conversationActions.createConversation.fulfilled.match(result)) {
      if (restoredDraft) dispatch(setNewConversationDraft(null));
      return result.payload.id;
    }
    update({ isSending: false });
    return null;
  };

  return {
    form,
    entryContactLocked: entryContactId !== undefined,
    query,
    results: session.results,
    searchStatus: session.searchStatus,
    isCreatingContact: session.isCreatingContact,
    inboxOptions,
    isLoadingInboxes,
    inboxLoadFailed: session.inboxLoadFailed,
    isPickingInbox,
    showCcBcc: session.showCcBcc,
    templates,
    canSend,
    hasContent,
    isSending,
    changeQuery,
    selectContact,
    createContact,
    removeContact,
    retryInboxes,
    selectInbox,
    toggleInboxList: () =>
      update(state => ({ isChangingInbox: inbox !== null && !state.isChangingInbox })),
    selectTemplate,
    setSubject: (subject: string) => update({ subject }),
    setCcEmails: (ccEmails: string) => update({ ccEmails }),
    setBccEmails: (bccEmails: string) => update({ bccEmails }),
    openCcBcc: () => update({ showCcBcc: true }),
    setMessage: (message: string) => update({ message }),
    setTemplateState,
    addAttachments,
    removeAttachment,
    saveDraft,
    discardDraft,
    send,
  };
};

export type NewConversationCompose = ReturnType<typeof useNewConversation>;
