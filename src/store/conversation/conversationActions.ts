import { createAsyncThunk } from '@reduxjs/toolkit';
import { ConversationService } from './conversationService';
import type {
  ConversationResponse,
  ConversationPayload,
  ApiErrorResponse,
  MessagesPayload,
  MessagesResponse,
  ConversationListResponse,
  ToggleConversationStatusPayload,
  BulkActionPayload,
  AssigneePayload,
  AssignTeamPayload,
  AssignTeamAPIResponse,
  AssigneeAPIResponse,
  MarkMessagesUnreadPayload,
  MarkMessageReadPayload,
  MarkMessageReadOrUnreadResponse,
  MuteOrUnmuteConversationPayload,
  ConversationLabelPayload,
  DeleteMessagePayload,
  DeleteMessageAPIResponse,
  TypingPayload,
  ToggleConversationStatusResponse,
  SendMessageAPIResponse,
  SendMessagePayload,
  TogglePriorityPayload,
  TranslateMessagePayload,
  TranslateMessageAPIResponse,
  PendingMessage,
  UpdateCustomAttributesPayload,
  UpdateCustomAttributesResponse,
} from './conversationTypes';
import { AxiosError } from 'axios';
import { MESSAGE_STATUS } from '@/constants';
import type { Message } from '@/types';
import {
  buildCreatePayload,
  createPendingMessage,
  hasMessageFailedWithExternalError,
} from '@/utils/messageUtils';
import { transformMessage } from '@/utils/camelCaseKeys';
import { Platform } from 'react-native';
import {
  notificationActions,
  type NotificationReadState,
} from '@/store/notification/notificationAction';
import { snapshotConversationCard, pruneConversationCard } from '@/services/voice/chatwootCalls';

const getSendMessageContentType = (file?: SendMessagePayload['file']) => {
  if (!file) return 'application/json';
  return Platform.OS === 'ios' ? file.type : 'multipart/form-data';
};

export const conversationActions = {
  fetchConversations: createAsyncThunk<ConversationListResponse, ConversationPayload>(
    'conversations/fetchConversations',
    async (payload, { rejectWithValue, signal }) => {
      try {
        return await ConversationService.getConversations(
          payload,
          payload.recovery ? signal : undefined,
        );
      } catch (error) {
        const { response } = error as AxiosError<ApiErrorResponse>;
        if (!response) {
          throw error;
        }
        return rejectWithValue(response.data);
      }
    },
  ),
  fetchConversation: createAsyncThunk<ConversationResponse, number>(
    'conversations/fetchConversation',
    async (conversationId, { rejectWithValue }) => {
      try {
        return await ConversationService.fetchConversation(conversationId);
      } catch (error) {
        const { response } = error as AxiosError<ApiErrorResponse>;
        if (!response) {
          throw error;
        }
        return rejectWithValue(response.data);
      }
    },
  ),
  recoverMessages: createAsyncThunk<MessagesResponse, MessagesPayload>(
    'conversations/recoverMessages',
    async (payload, { signal }) => {
      const first = await ConversationService.fetchPreviousMessages(payload, signal);
      if (signal.aborted || payload.afterId == null || first.messages.length < 100) return first;

      const messages: Message[] = [];
      const fetchRange = async (afterId: number, beforeId: number): Promise<void> => {
        if (signal.aborted) return;
        const page = await ConversationService.fetchPreviousMessages(
          {
            conversationId: payload.conversationId,
            afterId,
            beforeId,
          },
          signal,
        );
        if (signal.aborted) return;
        if (page.messages.length < 1000) {
          messages.push(...page.messages);
          return;
        }
        if (beforeId - afterId <= 1) throw new Error('Message recovery range cannot be split');
        const pivots = [...new Set(page.messages.map(message => message.id))]
          .filter(id => Number.isSafeInteger(id) && id > afterId && id < beforeId)
          .sort((a, b) => a - b);
        const split =
          pivots[Math.floor(pivots.length / 2)] ?? afterId + Math.floor((beforeId - afterId) / 2);
        await fetchRange(afterId, split);
        await fetchRange(split, beforeId);
      };
      await fetchRange(payload.afterId + 1, Number.MAX_SAFE_INTEGER);
      return { ...first, messages };
    },
  ),
  fetchPreviousMessages: createAsyncThunk<MessagesResponse, MessagesPayload>(
    'conversations/fetchPreviousMessages',
    async (payload, { rejectWithValue }) => {
      try {
        return await ConversationService.fetchPreviousMessages(payload);
      } catch (error) {
        const { response } = error as AxiosError<ApiErrorResponse>;
        if (!response) {
          throw error;
        }
        return rejectWithValue(response.data);
      }
    },
  ),
  sendMessage: createAsyncThunk<SendMessageAPIResponse, SendMessagePayload>(
    'conversations/sendMessage',
    async (sendMessagePayload, { dispatch, rejectWithValue }) => {
      const { conversationId } = sendMessagePayload;
      const pendingMessage = createPendingMessage(sendMessagePayload);

      try {
        dispatch({
          type: 'conversation/addOrUpdateMessage',
          payload: {
            ...pendingMessage,
            status: MESSAGE_STATUS.PROGRESS,
          },
        });
        const payload = buildCreatePayload(pendingMessage);
        const { file } = sendMessagePayload;
        const contentType = getSendMessageContentType(file);

        const response = await ConversationService.sendMessage(conversationId, payload, {
          headers: {
            'Content-Type': contentType,
          },
        });

        const camelCaseMessage = transformMessage(response);

        dispatch({
          type: 'conversation/addOrUpdateMessage',
          payload: {
            ...camelCaseMessage,
            status: MESSAGE_STATUS.SENT,
          },
        });
        return response;
      } catch (error) {
        const { response } = error as AxiosError<ApiErrorResponse>;
        const errorMessage = response?.data?.errors?.[0];
        dispatch({
          type: 'conversation/addOrUpdateMessage',
          payload: {
            ...pendingMessage,
            meta: {
              error: errorMessage,
            },
            status: MESSAGE_STATUS.FAILED,
          },
        });
        if (!response) {
          throw error;
        }
        return rejectWithValue(response.data);
      }
    },
  ),
  retryMessage: createAsyncThunk<SendMessageAPIResponse, Message>(
    'conversations/retryMessage',
    async (failedMessage, { dispatch, rejectWithValue }) => {
      const { conversationId, id } = failedMessage;

      try {
        dispatch({
          type: 'conversation/addOrUpdateMessage',
          payload: {
            ...failedMessage,
            status: MESSAGE_STATUS.PROGRESS,
          },
        });

        // A message that reached the server and failed to deliver is retried through the retry
        // endpoint. One that never left the app is created again from the stored pending message.
        let response: SendMessageAPIResponse;
        if (hasMessageFailedWithExternalError(failedMessage)) {
          response = await ConversationService.retryMessage({ conversationId, messageId: id });
        } else {
          const pendingMessage = failedMessage as unknown as PendingMessage;
          const payload = buildCreatePayload(pendingMessage);
          response = await ConversationService.sendMessage(conversationId, payload, {
            headers: {
              'Content-Type': getSendMessageContentType(pendingMessage.file),
            },
          });
        }

        const camelCaseMessage = transformMessage(response);

        dispatch({
          type: 'conversation/addOrUpdateMessage',
          payload: {
            ...camelCaseMessage,
            status: MESSAGE_STATUS.SENT,
          },
        });
        return response;
      } catch (error) {
        const { response } = error as AxiosError<ApiErrorResponse>;
        const errorMessage = response?.data?.errors?.[0];
        dispatch({
          type: 'conversation/addOrUpdateMessage',
          payload: {
            ...failedMessage,
            meta: {
              error: errorMessage,
            },
            status: MESSAGE_STATUS.FAILED,
          },
        });
        if (!response) {
          throw error;
        }
        return rejectWithValue(response.data);
      }
    },
  ),
  toggleConversationStatus: createAsyncThunk<
    ToggleConversationStatusResponse,
    ToggleConversationStatusPayload
  >('conversations/toggleConversationStatus', async (payload, { rejectWithValue }) => {
    try {
      return await ConversationService.toggleConversationStatus(payload);
    } catch (error) {
      const { response } = error as AxiosError<ApiErrorResponse>;
      if (!response) {
        throw error;
      }
      return rejectWithValue(response.data);
    }
  }),
  updateCustomAttributes: createAsyncThunk<
    UpdateCustomAttributesResponse,
    UpdateCustomAttributesPayload
  >('conversations/updateCustomAttributes', async (payload, { rejectWithValue }) => {
    try {
      return await ConversationService.updateCustomAttributes(payload);
    } catch (error) {
      const { response } = error as AxiosError<ApiErrorResponse>;
      if (!response) {
        throw error;
      }
      return rejectWithValue(response.data);
    }
  }),
  bulkAction: createAsyncThunk<void, BulkActionPayload>(
    'conversations/bulkAction',
    async (payload, { rejectWithValue }) => {
      await ConversationService.bulkAction(payload);
    },
  ),
  assignConversation: createAsyncThunk<AssigneeAPIResponse, AssigneePayload>(
    'conversations/assignConversation',
    async (payload, { rejectWithValue }) => {
      try {
        return await ConversationService.assignConversation(payload);
      } catch (error) {
        const { response } = error as AxiosError<ApiErrorResponse>;
        if (!response) {
          throw error;
        }
        return rejectWithValue(response.data);
      }
    },
  ),
  assignTeam: createAsyncThunk<AssignTeamAPIResponse, AssignTeamPayload>(
    'conversations/assignTeam',
    async (payload, { rejectWithValue }) => {
      try {
        return await ConversationService.assignTeam(payload);
      } catch (error) {
        const { response } = error as AxiosError<ApiErrorResponse>;
        if (!response) {
          throw error;
        }
        return rejectWithValue(response.data);
      }
    },
  ),
  markMessagesUnread: createAsyncThunk<
    MarkMessageReadOrUnreadResponse,
    MarkMessagesUnreadPayload,
    { rejectValue: ApiErrorResponse }
  >('conversations/markMessagesUnread', async (payload, { rejectWithValue }) => {
    try {
      return await ConversationService.markMessagesUnread(payload);
    } catch (error) {
      const { response } = error as AxiosError<ApiErrorResponse>;
      if (!response) {
        throw error;
      }
      return rejectWithValue(response.data);
    }
  }),
  markMessageRead: createAsyncThunk<
    MarkMessageReadOrUnreadResponse,
    MarkMessageReadPayload,
    { rejectValue: ApiErrorResponse; state: NotificationReadState }
  >('conversations/markMessageRead', async (payload, { rejectWithValue, getState, dispatch }) => {
    const initial = getState();
    const accountId = initial.auth.user?.account_id;
    const generation = initial.notifications.generation;
    const userId = initial.auth.user?.id;
    const cardIds =
      initial.auth.headers && accountId && userId
        ? snapshotConversationCard(
            initial.settings.installationUrl,
            String(userId),
            String(accountId),
            String(payload.conversationId),
          )
        : [];
    const known = Object.values(initial.notifications.entities)
      .filter(
        n =>
          n &&
          !n.readAt &&
          n.primaryActorType === 'Conversation' &&
          n.primaryActor?.id === payload.conversationId &&
          (n.accountId == null || n.accountId === accountId),
      )
      .map(n => ({ id: n!.id, version: initial.notifications.versions[n!.id] ?? 0 }));
    try {
      const result = await ConversationService.markMessageRead(payload);
      const current = getState();
      const seenBefore = Math.floor(result.agentLastSeenAt) * 1000;
      if (
        cardIds.length > 0 &&
        Number.isSafeInteger(seenBefore) &&
        seenBefore > 0 &&
        accountId &&
        userId &&
        initial.auth.headers &&
        current.auth.headers === initial.auth.headers &&
        current.auth.user?.id === userId &&
        current.auth.user?.account_id === accountId &&
        current.settings.installationUrl === initial.settings.installationUrl &&
        current.notifications.generation === generation
      ) {
        pruneConversationCard(
          initial.settings.installationUrl,
          String(userId),
          String(accountId),
          String(payload.conversationId),
          cardIds,
          seenBefore,
        );
      }
      for (const { id, version } of known) {
        const state = getState();
        const notification = state.notifications.entities[id];
        if (
          !accountId ||
          state.auth.user?.account_id !== accountId ||
          state.auth.user?.id !== userId ||
          state.notifications.generation !== generation
        )
          break;
        if (
          notification &&
          !notification.readAt &&
          (state.notifications.versions[id] ?? 0) === version
        ) {
          await dispatch(notificationActions.markOneAsRead(id));
        }
      }
      return result;
    } catch (error) {
      const { response } = error as AxiosError<ApiErrorResponse>;
      if (!response) {
        throw error;
      }
      return rejectWithValue(response.data);
    }
  }),
  muteConversation: createAsyncThunk<
    {
      conversationId: number;
    },
    MuteOrUnmuteConversationPayload
  >('conversations/muteConversation', async (payload, { rejectWithValue }) => {
    await ConversationService.muteConversation(payload);
    return { conversationId: payload.conversationId };
  }),
  unmuteConversation: createAsyncThunk<
    {
      conversationId: number;
    },
    MuteOrUnmuteConversationPayload
  >('conversations/unmuteConversation', async (payload, { rejectWithValue }) => {
    await ConversationService.unmuteConversation(payload);
    return { conversationId: payload.conversationId };
  }),
  addOrUpdateConversationLabels: createAsyncThunk<void, ConversationLabelPayload>(
    'conversations/addOrUpdateConversationLabels',
    async (payload, { rejectWithValue }) => {
      await ConversationService.addOrUpdateConversationLabels(payload);
    },
  ),
  deleteMessage: createAsyncThunk<DeleteMessageAPIResponse, DeleteMessagePayload>(
    'conversations/deleteMessage',
    async (payload, { rejectWithValue }) => {
      return await ConversationService.deleteMessage(payload);
    },
  ),
  toggleTyping: createAsyncThunk<void, TypingPayload>(
    'conversations/toggleTyping',
    async (payload, { rejectWithValue }) => {
      return await ConversationService.toggleTyping(payload);
    },
  ),
  togglePriority: createAsyncThunk<void, TogglePriorityPayload>(
    'conversations/togglePriority',
    async (payload, { rejectWithValue }) => {
      return await ConversationService.togglePriority(payload);
    },
  ),
  translateMessage: createAsyncThunk<
    TranslateMessageAPIResponse & {
      conversationId: number;
      messageId: number;
      targetLanguage: string;
    },
    TranslateMessagePayload
  >('conversations/translateMessage', async (payload, { rejectWithValue }) => {
    try {
      const response = await ConversationService.translateMessage(payload);
      return {
        ...response,
        conversationId: payload.conversationId,
        messageId: payload.messageId,
        targetLanguage: payload.targetLanguage,
      };
    } catch (error) {
      const { response } = error as AxiosError<ApiErrorResponse>;
      if (!response) {
        throw error;
      }
      return rejectWithValue(response.data);
    }
  }),
};
