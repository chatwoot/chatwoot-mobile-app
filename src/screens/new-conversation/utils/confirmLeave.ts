import { Alert } from 'react-native';

import i18n from '@/i18n';

import type { NewConversationCompose } from '../useNewConversation';

export const confirmLeave = (compose: NewConversationCompose, leave: () => void) => {
  if (compose.isSending) return;
  if (!compose.hasContent) {
    leave();
    return;
  }
  Alert.alert(
    i18n.t('NEW_CONVERSATION.CLOSE_PROMPT.TITLE'),
    compose.form.attachments.length > 0
      ? i18n.t('NEW_CONVERSATION.CLOSE_PROMPT.MESSAGE')
      : undefined,
    [
      { text: i18n.t('NEW_CONVERSATION.CLOSE_PROMPT.KEEP_EDITING'), style: 'cancel' },
      {
        text: i18n.t('NEW_CONVERSATION.CLOSE_PROMPT.DISCARD'),
        style: 'destructive',
        onPress: () => {
          compose.discardDraft();
          leave();
        },
      },
      {
        text: i18n.t('NEW_CONVERSATION.CLOSE_PROMPT.SAVE'),
        onPress: () => {
          compose.saveDraft();
          leave();
        },
      },
    ],
  );
};
