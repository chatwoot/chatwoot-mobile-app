import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import actionCableConnector from '@/utils/actionCable';
import { useInboxRevalidation } from '../useInboxRevalidation';
import reducer, { resetNotifications } from '@/store/notification/notificationSlice';
import { notificationActions } from '@/store/notification/notificationAction';
import type { Notification } from '@/types/Notification';

jest.mock('@/utils/pushUtils', () => ({ updateBadgeCount: jest.fn() }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: jest.fn() }));
jest.mock('@/utils/actionCable', () => ({
  __esModule: true,
  default: { subscribeToReconnect: jest.fn() },
}));

beforeEach(() => {
  jest.clearAllMocks();
  (actionCableConnector.subscribeToReconnect as jest.Mock).mockImplementation(() => jest.fn());
});

test('revalidates on later focus and foreground, not first focus', () => {
  const refresh = jest.fn();
  let onAppStateChange!: (state: string) => void;
  const remove = jest.fn();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    onAppStateChange = listener as (state: string) => void;
    return { remove };
  });
  const Screen = () => {
    useInboxRevalidation(refresh);
    return null;
  };
  (useIsFocused as jest.Mock).mockReturnValue(true);
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(<Screen />);
  });
  expect(refresh).not.toHaveBeenCalled();
  (useIsFocused as jest.Mock).mockReturnValue(false);
  act(() => {
    renderer.update(<Screen />);
  });
  act(() => {
    onAppStateChange('active');
  });
  expect(refresh).not.toHaveBeenCalled();
  (useIsFocused as jest.Mock).mockReturnValue(true);
  act(() => {
    renderer.update(<Screen />);
  });
  expect(refresh).toHaveBeenCalledTimes(1);
  act(() => {
    onAppStateChange('active');
  });
  expect(refresh).toHaveBeenCalledTimes(2);
  act(() => {
    renderer.unmount();
  });
  jest.restoreAllMocks();
});

test('revalidates on reconnect only while focused and removes its subscription', () => {
  const refresh = jest.fn();
  let reconnect!: () => void;
  const unsubscribe = jest.fn();
  (actionCableConnector.subscribeToReconnect as jest.Mock).mockImplementation(listener => {
    reconnect = listener;
    return unsubscribe;
  });
  const Screen = () => {
    useInboxRevalidation(refresh);
    return null;
  };
  (useIsFocused as jest.Mock).mockReturnValue(true);
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(<Screen />);
  });
  act(() => {
    reconnect();
  });
  expect(refresh).toHaveBeenCalledTimes(1);
  (useIsFocused as jest.Mock).mockReturnValue(false);
  act(() => {
    renderer.update(<Screen />);
  });
  expect(unsubscribe).toHaveBeenCalledTimes(1);
  expect(actionCableConnector.subscribeToReconnect).toHaveBeenCalledTimes(1);
  act(() => renderer.unmount());
});

test('revalidation retains previously loaded pages', () => {
  const page1 = { page: 1, sort_order: 'desc' as const };
  const page2 = { page: 2, sort_order: 'desc' as const };
  const refresh = { ...page1, reconcile: true };
  const result = (id: number, page: string) => ({
    payload: [{ id } as Notification],
    meta: { currentPage: page, unreadCount: 1, count: 2 },
  });
  let state = reducer(undefined, notificationActions.fetchNotifications.pending('one', page1));
  state = reducer(
    state,
    notificationActions.fetchNotifications.fulfilled(result(1, '1'), 'one', page1),
  );
  state = reducer(state, notificationActions.fetchNotifications.pending('two', page2));
  state = reducer(
    state,
    notificationActions.fetchNotifications.fulfilled(result(2, '2'), 'two', page2),
  );
  state = reducer(state, notificationActions.fetchNotifications.pending('refresh', refresh));
  state = reducer(
    state,
    notificationActions.fetchNotifications.fulfilled(result(1, '1'), 'refresh', refresh),
  );
  expect(state.ids).toEqual([1, 2]);
  expect(state.currentPage).toBe('2');
});

test('late refresh cannot overwrite a newer account or sort request', () => {
  const oldArg = { page: 1, sort_order: 'desc' as const };
  const newArg = { page: 1, sort_order: 'asc' as const };
  let state = reducer(undefined, notificationActions.fetchNotifications.pending('old', oldArg));
  state = reducer(state, resetNotifications());
  state = reducer(state, notificationActions.fetchNotifications.pending('new', newArg));
  const result = (id: number) => ({
    payload: [{ id } as Notification],
    meta: { currentPage: '1', unreadCount: 1, count: 1 },
  });
  state = reducer(
    state,
    notificationActions.fetchNotifications.fulfilled(result(2), 'new', newArg),
  );
  state = reducer(
    state,
    notificationActions.fetchNotifications.fulfilled(result(1), 'old', oldArg),
  );
  expect(state.ids).toEqual([2]);
});
