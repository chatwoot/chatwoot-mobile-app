import reducer, { updateNotification } from '../notificationSlice';
import { notificationActions } from '../notificationAction';
import { NotificationService } from '../notificationService';
import { repairPersistedNotifications } from '../notificationPersistUtils';
import type { RootState } from '@/store';
import type { Notification } from '@/types/Notification';

jest.mock('@/utils/pushUtils', () => ({ updateBadgeCount: jest.fn() }));

const item = (id: number, type: 'Conversation' | 'Message' = 'Conversation') =>
  ({ id, primaryActorId: 500, primaryActorType: type, primaryActor: { id: 12 } }) as Notification;
const response = (payload: Notification[]) => ({
  payload,
  meta: { currentPage: '1', unreadCount: payload.length, count: payload.length },
});
const fetchArg = { page: 1, sort_order: 'desc' as const };

function loaded() {
  const state = reducer(
    undefined,
    notificationActions.fetchNotifications.pending('fetch', fetchArg),
  );
  return reducer(
    state,
    notificationActions.fetchNotifications.fulfilled(
      response([item(1), item(2), item(3, 'Message')]),
      'fetch',
      fetchArg,
    ),
  );
}

test('exact confirmation marks only the requested row and never counts twice', () => {
  let state = loaded();
  state = reducer(state, notificationActions.markOneAsRead.pending('read', 1));
  state = reducer(state, notificationActions.markOneAsRead.fulfilled(1, 'read', 1));
  expect(state.entities[1]?.readAt).toBeTruthy();
  expect(state.entities[2]?.readAt).toBeFalsy();
  expect(state.entities[3]?.readAt).toBeFalsy();
  expect(state.unreadCount).toBe(2);
  state = reducer(state, notificationActions.markOneAsRead.pending('again', 1));
  state = reducer(state, notificationActions.markOneAsRead.fulfilled(1, 'again', 1));
  expect(state.unreadCount).toBe(2);
});

test('failed exact read leaves the notification unread', () => {
  let state = loaded();
  state = reducer(state, notificationActions.markOneAsRead.pending('read', 1));
  state = reducer(
    state,
    notificationActions.markOneAsRead.rejected(new Error('offline'), 'read', 1),
  );
  expect(state.entities[1]?.readAt).toBeFalsy();
  expect(state.unreadCount).toBe(3);
});

test('socket and later unread win over delayed HTTP and stale snapshots', () => {
  let state = loaded();
  state = reducer(state, notificationActions.fetchNotifications.pending('old', fetchArg));
  state = reducer(state, notificationActions.markOneAsRead.pending('read', 1));
  state = reducer(
    state,
    updateNotification({
      accountId: 1,
      count: 3,
      unreadCount: 2,
      notification: { ...item(1), readAt: 'server' },
    }),
  );
  state = reducer(state, notificationActions.markOneAsRead.fulfilled(1, 'read', 1));
  expect(state.unreadCount).toBe(2);
  state = reducer(
    state,
    notificationActions.fetchNotifications.fulfilled(response([item(1)]), 'old', fetchArg),
  );
  expect(state.entities[1]?.readAt).toBe('server');
  state = reducer(state, notificationActions.markOneAsRead.pending('late', 1));
  state = reducer(
    state,
    updateNotification({ accountId: 1, count: 3, unreadCount: 3, notification: item(1) }),
  );
  state = reducer(state, notificationActions.markOneAsRead.fulfilled(1, 'late', 1));
  expect(state.entities[1]?.readAt).toBeFalsy();
  expect(state.unreadCount).toBe(3);
});

test('initial fetch merges unchanged rows around a socket update', () => {
  let state = reducer(
    undefined,
    notificationActions.fetchNotifications.pending('initial', fetchArg),
  );
  state = reducer(
    state,
    updateNotification({
      accountId: 1,
      count: 2,
      unreadCount: 1,
      notification: { ...item(1), readAt: 'server' },
    }),
  );
  state = reducer(
    state,
    notificationActions.fetchNotifications.fulfilled(
      response([item(1), item(2)]),
      'initial',
      fetchArg,
    ),
  );
  expect(state.entities[1]?.readAt).toBe('server');
  expect(state.entities[2]).toBeDefined();
  expect(state.unreadCount).toBe(1);
});

test('exact read fences account, session and notification generation without exposing errors', async () => {
  const headers = { uid: 'user', client: 'client', 'access-token': 'secret' };
  let state = {
    auth: { user: { id: 1, account_id: 2 }, headers },
    settings: { installationUrl: 'https://example.test' },
    notifications: { generation: 0, requests: {} },
  } as unknown as RootState;
  const request = jest
    .spyOn(NotificationService, 'markOneAsRead')
    .mockImplementation(async (_, config) => {
      expect(config.accountId).toBe(2);
      expect(config.sessionCurrent?.()).toBe(true);
      state = { ...state, notifications: { ...state.notifications, generation: 1 } };
      expect(config.sessionCurrent?.()).toBe(false);
    });
  const dispatch = jest.fn();
  const result = await notificationActions.markOneAsRead(1)(dispatch, () => state, undefined);
  expect(notificationActions.markOneAsRead.rejected.match(result)).toBe(true);
  expect(result.payload).toBe('Notification read canceled');
  request.mockRejectedValueOnce({ config: { headers } });
  const failed = await notificationActions.markOneAsRead(1)(dispatch, () => state, undefined);
  expect(failed.payload).toBe('Failed to mark notification as read');
  request.mockRestore();
});

test('restored notifications retain rows and counts but discard old in-flight requests', () => {
  const persisted = {
    notifications: {
      ids: [1],
      entities: { 1: item(1) },
      unreadCount: 1,
      totalCount: 1,
      uiFlags: { isLoading: true, isAllNotificationsRead: false },
    },
  };
  const old = repairPersistedNotifications(persisted).notifications;
  expect(old.ids).toEqual([1]);
  expect(old.entities[1]).toEqual(item(1));
  expect(old.unreadCount).toBe(1);
  expect(old).toMatchObject({
    revision: 0,
    generation: 0,
    versions: {},
    requests: {},
    uiFlags: { isLoading: false, isAllNotificationsRead: false },
  });
  const recent = repairPersistedNotifications({
    notifications: {
      ...old,
      requests: { pending: { id: 1, version: 0 } },
      fetchRequest: { id: 'fetch', revision: 4 },
    },
  }).notifications;
  expect(recent.requests).toEqual({});
  expect(recent.fetchRequest).toBeUndefined();
});
