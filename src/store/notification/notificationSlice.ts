import { createSlice, createEntityAdapter, PayloadAction } from '@reduxjs/toolkit';
import type { NotificationCreatedResponse, NotificationRemovedResponse } from './notificationTypes';
import { Notification } from '@/types/Notification';
import { notificationActions } from './notificationAction';
import { updateBadgeCount } from '@/utils/pushUtils';

export interface NotificationState {
  unreadCount: number;
  totalCount: number;
  currentPage: string;
  error: string | null;
  revision: number;
  generation: number;
  versions: Record<number, number>;
  requests: Record<string, { id: number; version: number }>;
  fetchRequest?: { id: string; revision: number };
  uiFlags: {
    isLoading: boolean;
    isAllNotificationsRead: boolean;
    isAllNotificationsFetched: boolean;
  };
}

export const notificationsAdapter = createEntityAdapter<Notification>();

const initialState = notificationsAdapter.getInitialState<NotificationState>({
  unreadCount: 0,
  totalCount: 0,
  currentPage: '1',
  error: null,
  revision: 0,
  generation: 0,
  versions: {},
  requests: {},
  uiFlags: {
    isLoading: false,
    isAllNotificationsRead: false,
    isAllNotificationsFetched: false,
  },
});

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    resetNotifications: state => {
      notificationsAdapter.removeAll(state);
      state.unreadCount = 0;
      state.totalCount = 0;
      state.currentPage = '1';
      state.error = null;
      state.revision += 1;
      state.generation += 1;
      state.versions = {};
      state.requests = {};
      state.fetchRequest = undefined;
    },
    addNotification(state, action: PayloadAction<NotificationCreatedResponse>) {
      const { notification, unreadCount } = action.payload;
      state.revision += 1;
      state.versions[notification.id] = state.revision;
      notificationsAdapter.addOne(state, notification);
      state.unreadCount = unreadCount;
      updateBadgeCount({ count: unreadCount });
    },
    removeNotification(state, action: PayloadAction<NotificationRemovedResponse>) {
      const { notification, unreadCount } = action.payload;
      state.revision += 1;
      state.versions[notification.id] = state.revision;
      notificationsAdapter.removeOne(state, notification.id);
      state.unreadCount = unreadCount;
      updateBadgeCount({ count: unreadCount });
    },
    updateNotification(state, action: PayloadAction<NotificationCreatedResponse>) {
      const { notification, unreadCount, count } = action.payload;
      state.revision += 1;
      state.versions[notification.id] = state.revision;
      if (state.entities[notification.id]) {
        notificationsAdapter.updateOne(state, {
          id: notification.id,
          changes: { readAt: notification.readAt },
        });
      } else {
        notificationsAdapter.addOne(state, notification);
      }
      if (typeof unreadCount === 'number') {
        state.unreadCount = unreadCount;
        updateBadgeCount({ count: unreadCount });
      }
      if (typeof count === 'number') state.totalCount = count;
    },
  },
  extraReducers: builder => {
    builder
      // Fetch notifications
      .addCase(notificationActions.fetchNotifications.pending, (state, action) => {
        state.fetchRequest = { id: action.meta.requestId, revision: state.revision };
        state.uiFlags.isLoading = true;
        state.error = null;
      })
      .addCase(notificationActions.fetchNotifications.fulfilled, (state, action) => {
        if (state.fetchRequest?.id !== action.meta.requestId) return;
        const revision = state.fetchRequest.revision;
        state.fetchRequest = undefined;
        state.uiFlags.isLoading = false;
        if (revision !== state.revision) {
          notificationsAdapter.upsertMany(
            state,
            action.payload.payload.filter(
              notification => (state.versions[notification.id] ?? 0) <= revision,
            ),
          );
          if (!action.meta.arg.reconcile) {
            state.currentPage = action.payload.meta.currentPage;
            state.uiFlags.isAllNotificationsFetched = action.payload.payload.length <= 15;
          }
          return;
        }
        const { meta, payload } = action.payload;
        state.unreadCount = meta.unreadCount;
        state.totalCount = meta.count;
        if (!action.meta.arg.reconcile) state.currentPage = meta.currentPage;
        state.uiFlags.isLoading = false;
        updateBadgeCount({ count: meta.unreadCount });
        if (meta.currentPage === '1' && !action.meta.arg.reconcile) {
          notificationsAdapter.setAll(state, payload);
        } else {
          notificationsAdapter.upsertMany(state, payload);
        }
        if (!action.meta.arg.reconcile)
          state.uiFlags.isAllNotificationsFetched = payload.length <= 15;
      })
      .addCase(notificationActions.fetchNotifications.rejected, (state, action) => {
        if (state.fetchRequest?.id !== action.meta.requestId) return;
        state.fetchRequest = undefined;
        state.uiFlags.isLoading = false;
        // Ignore responses fenced during an account switch; a fresh fetch is already running.
        if (action.error?.name === 'CanceledError') {
          return;
        }
        state.uiFlags.isAllNotificationsRead = true;
        state.error = (action.payload as string) ?? 'Failed to fetch notifications';
      })
      .addCase(notificationActions.delete.fulfilled, (state, action: PayloadAction<number>) => {
        state.revision += 1;
        state.versions[action.payload] = state.revision;
        notificationsAdapter.removeOne(state, action.payload);
      })
      .addCase(notificationActions.markOneAsRead.pending, (state, action) => {
        const id = action.meta.arg;
        state.requests[action.meta.requestId] = { id, version: state.versions[id] ?? 0 };
      })
      .addCase(notificationActions.markAllAsRead.fulfilled, state => {
        state.unreadCount = 0;
        state.revision += 1;
        // Iterate over all notifications and mark them as read
        Object.values(state.entities).forEach(notification => {
          if (notification) {
            state.versions[notification.id] = state.revision;
            notificationsAdapter.updateOne(state, {
              id: notification.id,
              changes: { readAt: new Date().toISOString() },
            });
          }
        });
        updateBadgeCount({ count: 0 });
      })
      .addCase(
        notificationActions.markAsUnread.fulfilled,
        (state, action: PayloadAction<number>) => {
          const notificationId = action.payload;
          state.revision += 1;
          state.versions[notificationId] = state.revision;
          const wasRead = !!state.entities[notificationId]?.readAt;
          notificationsAdapter.updateOne(state, {
            id: notificationId,
            changes: { readAt: undefined },
          });
          if (wasRead) state.unreadCount += 1;
          updateBadgeCount({ count: state.unreadCount });
        },
      )
      .addCase(notificationActions.markOneAsRead.fulfilled, (state, action) => {
        const request = state.requests[action.meta.requestId];
        delete state.requests[action.meta.requestId];
        if (request) {
          const { id, version } = request;
          const notification = state.entities[id];
          if (notification && !notification.readAt && (state.versions[id] ?? 0) === version) {
            notification.readAt = new Date().toISOString();
            state.revision += 1;
            state.versions[id] = state.revision;
            state.unreadCount = Math.max(0, state.unreadCount - 1);
          }
        }
        updateBadgeCount({ count: state.unreadCount });
      })
      .addCase(notificationActions.markOneAsRead.rejected, (state, action) => {
        delete state.requests[action.meta.requestId];
      });
  },
});

export const { resetNotifications, addNotification, removeNotification, updateNotification } =
  notificationsSlice.actions;
export default notificationsSlice.reducer;
