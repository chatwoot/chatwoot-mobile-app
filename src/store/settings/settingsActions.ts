import { createAsyncThunk } from '@reduxjs/toolkit';
import * as Sentry from '@sentry/react-native';

import { getMessaging, getToken } from '@react-native-firebase/messaging';
import {
  getSystemName,
  getManufacturer,
  getModel,
  getApiLevel,
  getBrand,
  getBuildNumber,
  getUniqueId,
} from 'react-native-device-info';

import { SettingsService } from './settingsService';
import type {
  NotificationSettings,
  NotificationSettingsPayload,
  InstallationUrls,
  PushPayload,
  VoipPushPayload,
} from './settingsTypes';
import { getVoipToken, isSystemCallUiAvailable } from '@/services/voice/chatwootCalls';
import I18n from '@/i18n';
import { URL_TYPE } from '@/constants/url';
import { checkValidUrl, extractDomain, handleApiError, buildWebSocketUrl } from './settingsUtils';
import { showToast } from '@/utils/toastUtils';
import { isUnactionablePushError } from '@/utils/sentryUtils';
import { getStore } from '@/store/storeAccessor';
import { setConversationCardSession } from '@/services/voice/chatwootCalls';

const createSettingsThunk = <TResponse, TPayload>(
  type: string,
  handler: (payload: TPayload) => Promise<TResponse>,
  errorMessage?: string,
) => {
  return createAsyncThunk<TResponse, TPayload>(type, async (payload, { rejectWithValue }) => {
    try {
      return await handler(payload);
    } catch (error) {
      return rejectWithValue(handleApiError(error, errorMessage));
    }
  });
};
export const saveKnownDeviceToken = async (
  fcmToken: string,
  isCurrent: () => boolean,
  android = false,
) => {
  const deviceId = await getUniqueId();
  const devicePlatform = getSystemName();
  const manufacturer = await getManufacturer();
  const model = await getModel();
  const apiLevel = await getApiLevel();
  const brandName = await getBrand();
  const buildNumber = await getBuildNumber();
  const pushData: PushPayload = {
    subscription_type: 'fcm',
    subscription_attributes: {
      deviceName: `${manufacturer} ${model}`,
      devicePlatform,
      apiLevel: apiLevel.toString(),
      brandName,
      buildNumber,
      push_token: fcmToken,
      device_id: deviceId,
    },
  };
  if (android && devicePlatform === 'Android' && isCurrent()) {
    const state = getStore().getState();
    const origin = state.settings.installationUrl;
    const userId = state.auth.user?.id;
    if (
      state.auth.headers &&
      userId &&
      origin &&
      setConversationCardSession(origin, String(userId)) &&
      isCurrent()
    ) {
      pushData.subscription_attributes.android_conversation_cards = 'v1';
    }
  }
  if (!isCurrent()) return false;
  await SettingsService.saveDeviceDetails(pushData, android, android ? isCurrent : undefined);
  return true;
};

export const registerAndroidToken = (token: string, isCurrent: () => boolean) => async () =>
  saveKnownDeviceToken(token, isCurrent, true);

export const settingsActions = {
  setInstallationUrl: createAsyncThunk<InstallationUrls, string>(
    'settings/setInstallationUrl',
    async (url, { rejectWithValue }) => {
      try {
        const installationUrl = extractDomain({ url });
        const INSTALLATION_URL = `${URL_TYPE}${installationUrl}/`;
        const WEB_SOCKET_URL = buildWebSocketUrl(installationUrl);

        if (!checkValidUrl({ url: INSTALLATION_URL })) {
          throw new Error(I18n.t('CONFIGURE_URL.ERROR'));
        }

        const isValid = await SettingsService.verifyInstallationUrl(INSTALLATION_URL);

        if (!isValid) {
          throw new Error(I18n.t('CONFIGURE_URL.ERROR'));
        }

        return {
          installationUrl: INSTALLATION_URL,
          webSocketUrl: WEB_SOCKET_URL,
          baseUrl: installationUrl,
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : I18n.t('CONFIGURE_URL.ERROR');
        showToast({ message });
        return rejectWithValue(message);
      }
    },
  ),

  getNotificationSettings: createSettingsThunk<NotificationSettings, void>(
    'settings/getNotificationSettings',
    () => SettingsService.getNotificationSettings(),
  ),

  updateNotificationSettings: createSettingsThunk<
    NotificationSettings,
    NotificationSettingsPayload
  >('settings/updateNotificationSettings', SettingsService.updateNotificationSettings),

  getChatwootVersion: createSettingsThunk<{ version: string }, { installationUrl: string }>(
    'settings/getChatwootVersion',
    ({ installationUrl }) => SettingsService.getChatwootVersion(installationUrl),
  ),

  saveDeviceDetails: createAsyncThunk<{ fcmToken: string }, void>(
    'settings/saveDeviceDetails',
    async (_, { rejectWithValue }) => {
      try {
        const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
        // https://github.com/invertase/react-native-firebase/issues/6893#issuecomment-1427998691
        // await messaging().registerDeviceForRemoteMessages();
        await sleep(1000);
        const fcmToken = await getToken(getMessaging());

        await saveKnownDeviceToken(fcmToken, () => true);
        return { fcmToken };
      } catch (error) {
        if (!isUnactionablePushError(error)) {
          Sentry.captureException(error);
        }
        return rejectWithValue(
          error instanceof Error ? error.message : 'Error saving device details',
        );
      }
    },
  ),

  saveVoipToken: createAsyncThunk<{ voipToken: string | null }, void>(
    'settings/saveVoipToken',
    async () => {
      if (!isSystemCallUiAvailable()) return { voipToken: null };
      const voipToken = getVoipToken() ?? null;
      if (!voipToken) return { voipToken: null };
      const payload: VoipPushPayload = {
        subscription_type: 'apns_voip',
        subscription_attributes: {
          devicePlatform: getSystemName(),
          push_token: voipToken,
          device_id: await getUniqueId(),
        },
      };
      await SettingsService.saveVoipToken(payload);
      return { voipToken };
    },
  ),

  removeDevice: createSettingsThunk<void, { pushToken: string }>(
    'settings/removeDevice',
    ({ pushToken }) => SettingsService.removeDevice({ push_token: pushToken }),
  ),
};
