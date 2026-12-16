import type { RootState } from '@/store';
import type { Notification } from '@/types/Notification';
import { getFilteredNotifications, selectAllNotifications } from '../notificationSelectors';

const buildNotification = (id: number, createdAt: number): Notification =>
  ({
    id,
    createdAt,
  }) as Notification;

const buildState = (entities: Record<number, Notification>) =>
  ({
    notifications: {
      ids: Object.keys(entities).map(Number),
      entities,
    },
  }) as unknown as RootState;

describe('getFilteredNotifications', () => {
  it('leaves the memoized source array unsorted', () => {
    const older = buildNotification(1, 100);
    const newer = buildNotification(2, 200);
    const state = buildState({ 1: older, 2: newer });
    const source = selectAllNotifications(state);

    const sorted = getFilteredNotifications(state, 'desc');

    expect(sorted.map(({ id }) => id)).toEqual([2, 1]);
    expect(source.map(({ id }) => id)).toEqual([1, 2]);
  });

  it('does not throw when the memoized source array is frozen', () => {
    const older = buildNotification(1, 100);
    const newer = buildNotification(2, 200);
    const state = buildState({ 1: older, 2: newer });
    Object.freeze(selectAllNotifications(state));

    expect(getFilteredNotifications(state, 'desc').map(({ id }) => id)).toEqual([2, 1]);
  });
});
