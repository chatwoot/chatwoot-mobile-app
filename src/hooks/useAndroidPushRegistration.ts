import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { getMessaging, getToken, onTokenRefresh } from '@react-native-firebase/messaging';
import * as Sentry from '@sentry/react-native';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { getStore } from '@/store/storeAccessor';
import { registerAndroidToken } from '@/store/settings/settingsActions';
import { setPushToken } from '@/store/settings/settingsSlice';
import { clearConversationCardSession } from '@/services/voice/chatwootCalls';

let inFlight: Promise<void> = Promise.resolve();
let active: { stop: () => Promise<string | undefined> } | undefined;

export const stopAndroidPushRegistration = () => active?.stop() ?? Promise.resolve(undefined);

export const useAndroidPushRegistration = () => {
  const dispatch = useAppDispatch();
  const headers = useAppSelector(state => state.auth.headers);
  const userId = useAppSelector(state => state.auth.user?.id);
  const installationUrl = useAppSelector(state => state.settings.installationUrl);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    if (!headers || !userId || !installationUrl) {
      clearConversationCardSession();
      return;
    }
    const store = getStore();
    let closed = false;
    let stopping = false;
    let confirmed: string | undefined;
    let pending: string | undefined;
    let retry = false;
    let processing = false;
    let reading = false;
    let generation = 0;
    let appState = AppState.currentState;
    const current = () => {
      const state = store.getState();
      return (
        !closed &&
        state.auth.headers === headers &&
        state.auth.user?.id === userId &&
        state.settings.installationUrl === installationUrl
      );
    };
    const schedule = () => {
      if (!pending || stopping || !current() || processing) return;
      const token = pending;
      const tokenGeneration = generation;
      pending = undefined;
      if (token === confirmed) return;
      processing = true;
      const run = inFlight.then(async () => {
        if (!current() || stopping) return;
        try {
          const sent = await dispatch(registerAndroidToken(token, current));
          if (sent && current()) {
            confirmed = token;
            dispatch(setPushToken(token));
          }
          retry = false;
        } catch (error) {
          const response =
            error && typeof error === 'object' && 'response' in error ? error.response : undefined;
          const status =
            response &&
            typeof response === 'object' &&
            'status' in response &&
            typeof response.status === 'number'
              ? response.status
              : undefined;
          retry = !status || status === 408 || status === 429 || status >= 500;
          if (retry && !pending) pending = token;
          Sentry.captureMessage(
            `Android push registration failed: ${retry ? 'transient' : 'permanent'}`,
          );
        }
      });
      inFlight = run.then(
        () => {},
        () => {},
      );
      void inFlight.then(() => {
        processing = false;
        if (
          pending &&
          (pending !== token || generation !== tokenGeneration) &&
          current() &&
          !stopping
        )
          schedule();
      });
    };
    const readToken = async () => {
      if (reading || !current() || stopping) return;
      reading = true;
      const started = generation;
      try {
        const token = await getToken(getMessaging());
        if (current() && !stopping && generation === started) {
          pending = token;
          retry = false;
          schedule();
        }
      } catch {
        if (current() && generation === started) retry = true;
      } finally {
        reading = false;
      }
    };
    const unsubscribeToken = onTokenRefresh(getMessaging(), token => {
      if (!current() || stopping) return;
      generation += 1;
      pending = token;
      retry = false;
      schedule();
    });
    const subscription = AppState.addEventListener('change', next => {
      const wasBackground = appState !== 'active';
      appState = next;
      if (next === 'active' && wasBackground && retry && current() && !stopping) {
        if (pending) schedule();
        else void readToken();
      }
    });
    const unsubscribeStore = store.subscribe(() => {
      if (!current()) {
        closed = true;
        const state = store.getState();
        if (
          !state.auth.headers ||
          state.auth.user?.id !== userId ||
          state.settings.installationUrl !== installationUrl
        ) {
          clearConversationCardSession();
        }
      }
    });
    const registration = {
      stop: async () => {
        stopping = true;
        pending = undefined;
        await inFlight;
        return current() ? confirmed : undefined;
      },
    };
    active = registration;
    void readToken();
    return () => {
      closed = true;
      unsubscribeToken();
      subscription.remove();
      unsubscribeStore();
      if (active === registration) active = undefined;
    };
  }, [dispatch, headers, userId, installationUrl]);
};
