import { Platform } from 'react-native';
import { NOTIFICATION_TYPES } from '@/constants';
import { Notification } from '@/types/Notification';
import { transformNotification } from '@/utils/camelCaseKeys';
import { isCallPush } from '@/utils/callNotifications';
import type { AuthState } from '@/store/auth/authSlice';

const positiveId = (value: unknown): number | undefined => {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value))) {
    return undefined;
  }
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
};

let notifee: typeof import('@notifee/react-native').default | undefined;

if (Platform.OS === 'ios') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  notifee = require('@notifee/react-native')
    .default as typeof import('@notifee/react-native').default;
}

export const clearAllDeliveredNotifications = async () => {
  if (Platform.OS === 'ios' && notifee) {
    await notifee.cancelAllNotifications();
  }
};

export const updateBadgeCount = async ({ count = 0 }) => {
  if (Platform.OS === 'ios' && count >= 0 && notifee) {
    await notifee.setBadgeCount(count);
  }
};

export const findConversationLinkFromPush = ({
  notification,
  installationUrl,
  currentAccountId,
}: {
  notification: Notification;
  installationUrl: string;
  currentAccountId?: number;
}) => {
  if (!notification || typeof notification !== 'object') return;
  const { notificationType, primaryActor, primaryActorId, primaryActorType } = notification;
  if (
    !NOTIFICATION_TYPES.includes(notificationType) ||
    !primaryActor ||
    typeof primaryActor !== 'object'
  )
    return;
  if (primaryActorType !== 'Conversation' && primaryActorType !== 'Message') return;
  const actorId = positiveId(primaryActorId);
  const actorObjectId = positiveId(primaryActor.id);
  const conversationId = positiveId(
    primaryActorType === 'Conversation' ? primaryActor.id : primaryActor.conversationId,
  );
  const accountId = positiveId(
    notification.accountId === undefined ? currentAccountId : notification.accountId,
  );
  if (!actorId || !actorObjectId || !conversationId || !accountId) return;
  return `${installationUrl}/app/accounts/${accountId}/conversations/${conversationId}/${actorId}/${primaryActorType}`;
};

interface FCMMessage {
  data?: {
    payload?: string;
    notification?: string;
  };
}

// A push can arrive without the field the branch below reads, and its contents
// come from the server, so a parse is never assumed to succeed.
const parseJSON = (value?: string) => {
  if (!value) {
    return null;
  }
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

export const findNotificationFromFCM = ({ message }: { message: FCMMessage }) => {
  // FCM HTTP v1
  if (message?.data?.payload) {
    return parseJSON(message.data.payload)?.data?.notification ?? null;
  }
  // FCM legacy. It will be deprecated soon
  return parseJSON(message?.data?.notification);
};

export const conversationLinkFromFCM = (
  message: FCMMessage,
  state: {
    auth: Pick<AuthState, 'user' | 'headers'>;
    settings: { installationUrl: string };
  },
) => {
  const { user, headers } = state.auth;
  const installationUrl = state.settings.installationUrl;
  if (!user || !headers || !installationUrl || isCallPush(message.data)) return;
  const raw = findNotificationFromFCM({ message });
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
  const notification = transformNotification(raw);
  const accountId = positiveId(
    notification.accountId === undefined ? user.account_id : notification.accountId,
  );
  if (!accountId || !user.accounts?.some(account => positiveId(account.id) === accountId)) return;
  return findConversationLinkFromPush({
    notification,
    installationUrl,
    currentAccountId: user.account_id,
  });
};
