import { useEffect, useRef } from 'react';
import { useAppDispatch } from '@/hooks';
import { togglePrivateMessage } from '@/store/conversation/sendMessageSlice';

// The reply mode is shared by every mounted chat, so a chat pushed on top can change it.
export const useRestoreReplyModeOnRefocus = (isPrivate: boolean, isFocused: boolean) => {
  const dispatch = useAppDispatch();
  const ownIsPrivate = useRef(isPrivate);
  const wasFocused = useRef(isFocused);

  useEffect(() => {
    const regainedFocus = isFocused && !wasFocused.current;
    wasFocused.current = isFocused;
    if (regainedFocus) {
      dispatch(togglePrivateMessage(ownIsPrivate.current));
      return;
    }
    if (isFocused) ownIsPrivate.current = isPrivate;
  }, [isFocused, isPrivate, dispatch]);
};
