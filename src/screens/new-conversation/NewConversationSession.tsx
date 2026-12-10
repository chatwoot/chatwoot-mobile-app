import React, {
  type PropsWithChildren,
  type SetStateAction,
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { useStore } from 'react-redux';
import type { Asset } from 'react-native-image-picker';

import type { RootState } from '@/store';
import type { Contact, TemplateFormState } from '@/types';
import { selectContactById } from '@/store/contact/contactSelectors';
import type { ContactableInbox } from '@/store/contact/contactTypes';
import {
  type NewConversationDraft,
  type NewConversationDraftContact,
  selectNewConversationDraft,
} from '@/store/conversation/sendMessageSlice';
import { createEmptyFormState } from '@/utils/messageTemplateUtils';

import { getDraftForEntry, toDraftContact } from './utils/newConversationUtils';

export type SearchStatus = 'idle' | 'loading' | 'done';

export type ComposeSessionState = {
  id: number;
  entryContactId: number | undefined;
  restoredDraft: NewConversationDraft | null;
  contact: NewConversationDraftContact | null;
  query: string;
  results: Contact[];
  searchStatus: SearchStatus;
  isCreatingContact: boolean;
  contactableInboxes: ContactableInbox[] | null;
  inboxLoadFailed: boolean;
  inboxRequestKey: number;
  inboxId: number | null;
  isChangingInbox: boolean;
  subject: string;
  ccEmails: string;
  bccEmails: string;
  showCcBcc: boolean;
  message: string;
  attachments: Asset[];
  templateKey: string | null;
  templateState: TemplateFormState;
  isSending: boolean;
};

export type ComposeSessionPatch =
  | Partial<ComposeSessionState>
  | ((state: ComposeSessionState) => Partial<ComposeSessionState>);

type ComposeSessionContextValue = {
  session: ComposeSessionState | null;
  start: (entryContactId?: number) => void;
  end: () => void;
  update: (patch: ComposeSessionPatch) => void;
};

const ComposeSessionContext = createContext<ComposeSessionContextValue | null>(null);

let nextSessionId = 1;

const createSession = (
  entryContactId: number | undefined,
  savedDraft: NewConversationDraft | null,
  entryContact: Contact | undefined,
): ComposeSessionState => {
  const restoredDraft = getDraftForEntry(savedDraft, entryContactId);
  const contact = restoredDraft?.contact ?? (entryContact ? toDraftContact(entryContact) : null);
  return {
    id: nextSessionId++,
    entryContactId,
    restoredDraft,
    contact,
    query: '',
    results: [],
    searchStatus: 'idle',
    isCreatingContact: false,
    contactableInboxes: null,
    inboxLoadFailed: false,
    inboxRequestKey: 0,
    inboxId: restoredDraft?.inboxId ?? null,
    isChangingInbox: false,
    subject: restoredDraft?.subject ?? '',
    ccEmails: restoredDraft?.ccEmails ?? '',
    bccEmails: restoredDraft?.bccEmails ?? '',
    showCcBcc: Boolean(restoredDraft?.ccEmails || restoredDraft?.bccEmails),
    message: restoredDraft?.message ?? '',
    attachments: [],
    templateKey: restoredDraft?.templateKey ?? null,
    templateState: restoredDraft?.templateState ?? createEmptyFormState(),
    isSending: false,
  };
};

export const NewConversationSessionProvider = ({ children }: PropsWithChildren) => {
  const store = useStore<RootState>();
  const [session, setSession] = useState<ComposeSessionState | null>(null);

  const start = useCallback(
    (entryContactId?: number) => {
      setSession(current => {
        if (current && current.entryContactId === entryContactId) return current;
        const state = store.getState();
        const entryContact =
          entryContactId === undefined ? undefined : selectContactById(state, entryContactId);
        return createSession(entryContactId, selectNewConversationDraft(state), entryContact);
      });
    },
    [store],
  );

  const end = useCallback(() => setSession(null), []);

  const update = useCallback((patch: ComposeSessionPatch) => {
    setSession(current => {
      if (!current) return current;
      const next = typeof patch === 'function' ? patch(current) : patch;
      return { ...current, ...next };
    });
  }, []);

  const value = useMemo(() => ({ session, start, end, update }), [session, start, end, update]);

  return <ComposeSessionContext.Provider value={value}>{children}</ComposeSessionContext.Provider>;
};

export const useComposeSession = () => {
  const value = useContext(ComposeSessionContext);
  if (!value) throw new Error('useComposeSession needs NewConversationSessionProvider');
  return value;
};

export const resolveAction = <T,>(action: SetStateAction<T>, current: T): T =>
  typeof action === 'function' ? (action as (value: T) => T)(current) : action;
