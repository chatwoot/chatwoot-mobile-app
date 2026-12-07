import { createAsyncThunk } from '@reduxjs/toolkit';
import { NotificationService } from './notificationService';
import type { NotificationResponse, ApiErrorResponse, InboxSortTypes } from './notificationTypes';
import { AxiosError } from 'axios';

import type { AuthState } from '@/store/auth/authSlice';
import type { Notification } from '@/types/Notification';
import type { NotificationState } from './notificationSlice';

export type NotificationReadState = {
  auth: Pick<AuthState, 'user' | 'headers'>;
  settings: { installationUrl: string };
  notifications: Pick<NotificationState, 'generation' | 'requests' | 'versions'> & {
    entities: Record<number, Notification | undefined>;
  };
};
export const notificationActions = {
  fetchNotifications: createAsyncThunk<
    NotificationResponse,
    { page: number; sort_order: InboxSortTypes; reconcile?: boolean }
  >('notifications/fetchNotifications', async (payload, { rejectWithValue }) => {
    try {
      return await NotificationService.getNotifications(payload.page, payload.sort_order);
    } catch (error) {
      const { response } = error as AxiosError<ApiErrorResponse>;
      if (!response) {
        throw error;
      }
      return rejectWithValue(response.data);
    }
  }),

  markOneAsRead: createAsyncThunk<number, number, { state: NotificationReadState }>(
    'notifications/markOneAsRead',
    async (notificationId, { getState, rejectWithValue }) => {
      const initial = getState();
      const accountId = initial.auth.user?.account_id;
      const userId = initial.auth.user?.id;
      const headers = initial.auth.headers;
      const installationUrl = initial.settings.installationUrl;
      const generation = initial.notifications.generation;
      const sessionCurrent = () => {
        const state = getState();
        return (
          !!accountId &&
          !!userId &&
          !!headers &&
          !!installationUrl &&
          state.auth.user?.account_id === accountId &&
          state.auth.user?.id === userId &&
          state.auth.headers === headers &&
          state.settings.installationUrl === installationUrl &&
          state.notifications.generation === generation
        );
      };
      try {
        if (!sessionCurrent()) return rejectWithValue('Notification read canceled');
        await NotificationService.markOneAsRead(notificationId, { accountId, sessionCurrent });
        if (!sessionCurrent()) return rejectWithValue('Notification read canceled');
        return notificationId;
      } catch {
        return rejectWithValue('Failed to mark notification as read');
      }
    },
    {
      condition: (id, { getState }) =>
        !Object.values(getState().notifications.requests).some(request => request.id === id),
    },
  ),

  markAllAsRead: createAsyncThunk<void, void>(
    'notifications/markAllAsRead',
    async (_, { rejectWithValue }) => {
      try {
        await NotificationService.markAllAsRead();
      } catch (error) {
        return rejectWithValue(error);
      }
    },
  ),

  markAsUnread: createAsyncThunk<number, number>(
    'notifications/markAsUnread',
    async (notificationId, { rejectWithValue }) => {
      try {
        await NotificationService.markAsUnread(notificationId);
        return notificationId;
      } catch (error) {
        return rejectWithValue(error);
      }
    },
  ),
  delete: createAsyncThunk<number, number>(
    'notifications/delete',
    async (notificationId, { rejectWithValue }) => {
      try {
        await NotificationService.delete(notificationId);
        return notificationId;
      } catch (error) {
        return rejectWithValue(error);
      }
    },
  ),
};
