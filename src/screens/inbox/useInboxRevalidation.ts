import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import actionCableConnector from '@/utils/actionCable';

export const useInboxRevalidation = (refresh: () => void) => {
  const isFocused = useIsFocused();
  const wasFocused = useRef(false);
  const hasFocused = useRef(false);

  useEffect(() => {
    if (isFocused && !wasFocused.current && hasFocused.current) refresh();
    if (isFocused) hasFocused.current = true;
    wasFocused.current = isFocused;
  }, [isFocused, refresh]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' && isFocused) refresh();
    });
    return () => subscription.remove();
  }, [isFocused, refresh]);

  useEffect(() => {
    if (!isFocused) return;
    return actionCableConnector.subscribeToReconnect(refresh);
  }, [isFocused, refresh]);
};
