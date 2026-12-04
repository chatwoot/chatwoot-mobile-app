import { createSlice, createEntityAdapter } from '@reduxjs/toolkit';
import { Conversation } from '@/types/Conversation';
import { conversationActions } from './conversationActions';
import { findPendingMessageIndex } from '@/utils/conversationUtils';

import { CONTENT_TYPES, MESSAGE_TYPES } from '@/constants';
import { Message } from '@/types/Message';
import { PendingMessage } from './conversationTypes';

export interface ConversationState {
  meta: {
    mineCount: number;
    unassignedCount: number;
    allCount: number;
  };
  error: string | null;
  isLoadingConversations: boolean;
  isLoadingMessages: boolean;
  isAllConversationsFetched: boolean;
  isAllMessagesFetched: boolean;
  // Whether all messages newer than the loaded set are fetched. False only after
  // a search jump, which loads a window that may sit before the latest messages.
  isAllNewerMessagesFetched: boolean;
  isConversationFetching: boolean;
  isChangingConversationStatus: boolean;
}

export const conversationAdapter = createEntityAdapter<Conversation>();

const initialState = conversationAdapter.getInitialState<ConversationState>({
  meta: {
    mineCount: 0,
    unassignedCount: 0,
    allCount: 0,
  },
  error: null,
  isLoadingConversations: false,
  isAllConversationsFetched: false,
  isLoadingMessages: false,
  isAllMessagesFetched: false,
  isAllNewerMessagesFetched: true,
  isConversationFetching: false,
  isChangingConversationStatus: false,
});

const isOutdatedConversationUpdate = (
  existingConversation: Conversation | undefined,
  incomingConversation: Conversation,
) => {
  const existingUpdatedAt = existingConversation?.updatedAt;
  const incomingUpdatedAt = incomingConversation.updatedAt;

  return (
    typeof existingUpdatedAt === 'number' &&
    typeof incomingUpdatedAt === 'number' &&
    incomingUpdatedAt < existingUpdatedAt
  );
};

const shouldKeepLocalStatusMarker = (
  existingConversation: Conversation | undefined,
  incomingConversation: Conversation,
): existingConversation is Conversation => {
  const localStatusUpdatedAt = existingConversation?.localStatusUpdatedAt;
  const existingUpdatedAt = existingConversation?.updatedAt;
  const incomingUpdatedAt = incomingConversation.updatedAt;

  return (
    typeof localStatusUpdatedAt === 'number' &&
    typeof existingUpdatedAt === 'number' &&
    typeof incomingUpdatedAt === 'number' &&
    localStatusUpdatedAt === existingUpdatedAt &&
    incomingUpdatedAt <= localStatusUpdatedAt
  );
};

const shouldPreserveLocalStatus = (
  existingConversation: Conversation | undefined,
  incomingConversation: Conversation,
) => {
  return (
    shouldKeepLocalStatusMarker(existingConversation, incomingConversation) &&
    existingConversation?.status !== incomingConversation.status &&
    existingConversation?.localStatusPreviousStatus === incomingConversation.status
  );
};

const preserveLocalStatus = (
  existingConversation: Conversation | undefined,
  incomingConversation: Conversation,
) => {
  if (!shouldKeepLocalStatusMarker(existingConversation, incomingConversation)) {
    return {
      ...incomingConversation,
      localStatusUpdatedAt: undefined,
      localStatusPreviousStatus: undefined,
    };
  }

  if (!shouldPreserveLocalStatus(existingConversation, incomingConversation)) {
    return {
      ...incomingConversation,
      localStatusUpdatedAt: existingConversation?.localStatusUpdatedAt,
      localStatusPreviousStatus: existingConversation?.localStatusPreviousStatus,
    };
  }

  return {
    ...incomingConversation,
    status: existingConversation.status,
    snoozedUntil: existingConversation.snoozedUntil,
    localStatusUpdatedAt: existingConversation.localStatusUpdatedAt,
    localStatusPreviousStatus: existingConversation.localStatusPreviousStatus,
  };
};

const conversationSlice = createSlice({
  name: 'conversation',
  initialState,
  reducers: {
    clearAllConversations: conversationAdapter.removeAll,
    addConversation: (state, action) => {
      const conversation = action.payload;
      conversationAdapter.addOne(state, conversation);
    },
    updateConversation: (state, action) => {
      const conversation = action.payload as Conversation;
      const conversationIds = conversationAdapter.getSelectors().selectIds(state);
      if (conversationIds.includes(conversation.id)) {
        const existingConversation = state.entities[conversation.id];
        if (isOutdatedConversationUpdate(existingConversation, conversation)) {
          return;
        }

        const { messages, ...conversationAttributes } = preserveLocalStatus(
          existingConversation,
          conversation,
        );
        conversationAdapter.updateOne(state, {
          id: conversation.id,
          changes: conversationAttributes,
        });
      } else {
        conversationAdapter.addOne(state, conversation);
      }
    },
    addOrUpdateMessage: (state, action) => {
      const message = action.payload as PendingMessage | Message;

      const { conversationId } = message;
      if (!conversationId) {
        return;
      }

      const conversation = state.entities[conversationId];

      // If the conversation is not present in the store, we don't need to add the message
      if (!conversation) {
        return;
      }
      // If the message type is incoming, set the can reply to true
      if (message.messageType === MESSAGE_TYPES.INCOMING) {
        conversation.canReply = true;
      }
      // Check message is already present in the conversation
      const pendingMessageIndex = findPendingMessageIndex(conversation, message);
      if (pendingMessageIndex !== -1) {
        conversation.messages[pendingMessageIndex] = message as Message;
      }
      // If the message is not present in the conversation, add it
      else {
        conversation.messages.push(message as Message);
      }
      conversation.timestamp = message.createdAt;
      conversation.unreadCount = (message as Message).conversation?.unreadCount || 0;
    },
    updateConversationLastActivity: (state, action) => {
      const { conversationId, lastActivityAt } = action.payload;
      const conversation = state.entities[conversationId];
      if (!conversation) {
        return;
      }
      conversation.lastActivityAt = lastActivityAt;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(conversationActions.fetchConversations.pending, state => {
        state.error = null;
        state.isLoadingConversations = true;
      })
      .addCase(conversationActions.fetchConversations.fulfilled, (state, action) => {
        const { conversations, meta } = action.payload;
        const conversationsToUpsert = conversations.filter(
          conversation =>
            !isOutdatedConversationUpdate(state.entities[conversation.id], conversation),
        );
        conversationAdapter.upsertMany(
          state,
          conversationsToUpsert.map(conversation => {
            const existing = state.entities[conversation.id];
            const incoming = preserveLocalStatus(existing, conversation);
            return action.meta.arg.recovery && existing
              ? {
                  ...incoming,
                  messages: existing.messages,
                  meta: {
                    ...existing.meta,
                    ...incoming.meta,
                    ...(incoming.meta?.sender && {
                      sender: { ...existing.meta?.sender, ...incoming.meta.sender },
                    }),
                    ...(incoming.meta?.assignee && {
                      assignee: { ...existing.meta?.assignee, ...incoming.meta.assignee },
                    }),
                    ...(incoming.meta?.team && {
                      team: { ...existing.meta?.team, ...incoming.meta.team },
                    }),
                  },
                  additionalAttributes: {
                    ...existing.additionalAttributes,
                    ...incoming.additionalAttributes,
                  },
                }
              : incoming;
          }),
        );
        state.isLoadingConversations = false;
        state.isAllConversationsFetched = conversations.length < 20 || false;
        state.meta = meta;
      })
      .addCase(conversationActions.fetchConversations.rejected, (state, { error }) => {
        state.isLoadingConversations = false;
      })
      .addCase(conversationActions.fetchConversation.pending, state => {
        state.error = null;
        state.isConversationFetching = true;
      })
      .addCase(conversationActions.fetchConversation.fulfilled, (state, { payload }) => {
        const { conversation } = payload;
        if (isOutdatedConversationUpdate(state.entities[conversation.id], conversation)) {
          state.isConversationFetching = false;
          return;
        }

        conversationAdapter.upsertOne(
          state,
          preserveLocalStatus(state.entities[conversation.id], conversation),
        );
        state.isConversationFetching = false;
        state.isAllMessagesFetched = false;
      })
      .addCase(conversationActions.fetchConversation.rejected, (state, action) => {
        // Ignore responses fenced during an account switch; a fresh fetch is already running.
        if (action.error?.name === 'CanceledError') {
          return;
        }
        state.isConversationFetching = false;
        state.error = state.error || 'Unable to load conversation';
      })
      .addCase(conversationActions.recoverMessages.fulfilled, (state, { payload }) => {
        const conversation = state.entities[payload.conversationId];
        if (!conversation || !state.isAllNewerMessagesFetched) return;
        payload.messages.forEach(message => {
          const index = findPendingMessageIndex(conversation, message);
          if (index === -1) conversation.messages.push(message);
          else if (
            conversation.messages[index].id !== message.id ||
            message.contentType === CONTENT_TYPES.VOICE_CALL
          )
            conversation.messages[index] = message;
        });
        conversation.messages.sort((a, b) => b.createdAt - a.createdAt);
        conversation.meta = { ...conversation.meta, ...payload.meta };
      })
      .addCase(conversationActions.fetchPreviousMessages.pending, (state, action) => {
        state.isLoadingMessages = true;
        if (action.meta.arg.resetMessages) state.isAllNewerMessagesFetched = false;
      })
      .addCase(conversationActions.fetchPreviousMessages.fulfilled, (state, action) => {
        const { messages, conversationId, meta: responseMeta } = action.payload;
        if (!state.entities[conversationId]) {
          return;
        }
        const conversation = state.entities[conversationId];
        const { afterId, beforeId, resetMessages } = action.meta.arg;

        if (resetMessages) {
          // Search navigation: replace the list with the target + older window so
          // there is no gap with previously loaded messages. Newer messages are
          // fetched separately and paged in on scroll-down.
          conversation.messages = [...messages].sort((a, b) => b.createdAt - a.createdAt);
          state.isAllMessagesFetched = messages.length < 20;
          state.isAllNewerMessagesFetched = false;
        } else if (afterId != null) {
          // Load newer: merge, dedupe, sort newest-first.
          const existingIds = new Set(conversation.messages.map(m => m.id));
          const newMessages = messages.filter(m => !existingIds.has(m.id));
          conversation.messages.push(...newMessages);
          conversation.messages.sort((a, b) => b.createdAt - a.createdAt);
          state.isAllNewerMessagesFetched = messages.length < 20;
        } else {
          // Fetched calls can carry newer statuses.
          const heldIndex = new Map(conversation.messages.map((m, index) => [m.id, index]));
          const unseen: Message[] = [];
          messages.forEach(message => {
            const index = heldIndex.get(message.id);
            if (index === undefined) {
              unseen.push(message);
            } else if (message.contentType === CONTENT_TYPES.VOICE_CALL) {
              conversation.messages[index] = message;
            }
          });
          conversation.messages.unshift(...unseen);
          state.isAllMessagesFetched = messages.length < 20 || false;
          // A first load (no beforeId) lands on the latest messages.
          if (beforeId == null) {
            state.isAllNewerMessagesFetched = true;
          }
        }

        conversation.meta = {
          ...conversation.meta,
          ...responseMeta,
        };
        state.isLoadingMessages = false;
      })
      .addCase(conversationActions.fetchPreviousMessages.rejected, state => {
        state.isLoadingMessages = false;
      })
      .addCase(conversationActions.toggleConversationStatus.pending, (state, action) => {
        state.isChangingConversationStatus = true;
      })
      .addCase(conversationActions.toggleConversationStatus.fulfilled, (state, { payload }) => {
        const { conversationId, currentStatus, snoozedUntil } = payload;
        const conversation = state.entities[conversationId];
        if (!conversation) {
          return;
        }
        conversation.localStatusPreviousStatus = conversation.status;
        conversation.status = currentStatus;
        conversation.snoozedUntil = snoozedUntil;
        conversation.localStatusUpdatedAt = conversation.updatedAt;
        state.isChangingConversationStatus = false;
      })
      .addCase(conversationActions.toggleConversationStatus.rejected, state => {
        state.isChangingConversationStatus = false;
      })
      .addCase(conversationActions.updateCustomAttributes.fulfilled, (state, { payload }) => {
        const conversation = state.entities[payload.conversationId];
        if (conversation) {
          conversation.customAttributes = payload.customAttributes;
        }
      })
      .addCase(conversationActions.muteConversation.fulfilled, (state, action) => {
        const { conversationId } = action.payload;
        const conversation = state.entities[conversationId];
        if (!conversation) {
          return;
        }
        conversation.muted = true;
      })
      .addCase(conversationActions.unmuteConversation.fulfilled, (state, action) => {
        const { conversationId } = action.payload;
        const conversation = state.entities[conversationId];
        if (!conversation) {
          return;
        }
        conversation.muted = false;
      })
      .addCase(conversationActions.markMessagesUnread.fulfilled, (state, action) => {
        const { conversationId, unreadCount, agentLastSeenAt } = action.payload;
        const conversation = state.entities[conversationId];
        if (!conversation) {
          return;
        }
        conversation.unreadCount = unreadCount;
        conversation.agentLastSeenAt = agentLastSeenAt;
      })
      .addCase(conversationActions.markMessageRead.fulfilled, (state, action) => {
        const { conversationId, agentLastSeenAt, unreadCount } = action.payload;
        const conversation = state.entities[conversationId];
        if (!conversation) {
          return;
        }
        conversation.unreadCount = unreadCount;
        conversation.agentLastSeenAt = agentLastSeenAt;
      })
      .addCase(conversationActions.translateMessage.fulfilled, (state, action) => {
        const { conversationId, messageId, targetLanguage, content } = action.payload;
        if (!content) {
          return;
        }
        const conversation = state.entities[conversationId];
        if (!conversation) {
          return;
        }
        const messageIndex = conversation.messages.findIndex(m => m.id === messageId);
        if (messageIndex !== -1) {
          const message = conversation.messages[messageIndex];
          const existing =
            message.contentAttributes ?? ({} as NonNullable<Message['contentAttributes']>);
          conversation.messages[messageIndex] = {
            ...message,
            contentAttributes: {
              ...existing,
              translations: {
                ...existing.translations,
                [targetLanguage]: content,
              },
            },
          };
        }
      });
  },
});

export const {
  clearAllConversations,
  updateConversation,
  updateConversationLastActivity,
  addOrUpdateMessage,
  addConversation,
} = conversationSlice.actions;

export default conversationSlice.reducer;
