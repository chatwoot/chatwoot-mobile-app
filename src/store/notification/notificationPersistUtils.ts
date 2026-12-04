export const repairPersistedNotifications = <
  T extends { notifications?: { uiFlags?: { isLoading?: boolean } } },
>(
  state: T,
): T => {
  if (!state.notifications) return state;
  return {
    ...state,
    notifications: {
      ...state.notifications,
      revision: 0,
      generation: 0,
      versions: {},
      requests: {},
      fetchRequest: undefined,
      uiFlags: { ...state.notifications.uiFlags, isLoading: false },
    },
  };
};
