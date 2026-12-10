import { useTailwind } from '@/theme/useTailwind';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icon, Spinner } from '@/components-next';
import i18n from '@/i18n';
import { RetryIcon } from '@/svg-icons';

import { useComposerVariant } from '../composerVariant';
import type { InboxSwitchLoss, NewConversationInbox } from '../utils/newConversationUtils';
import { InboxRow } from './InboxRow';
import { SectionHeader } from './SectionHeader';

type InboxPickerProps = {
  inboxes: NewConversationInbox[];
  selectedInboxId: number | null;
  contactName: string;
  isLoading: boolean;
  loadFailed: boolean;
  getSwitchLoss: (inbox: NewConversationInbox) => InboxSwitchLoss;
  onSelect: (inbox: NewConversationInbox) => void;
  onRetry: () => void;
};

export const InboxPicker = ({
  inboxes,
  selectedInboxId,
  contactName,
  isLoading,
  loadFailed,
  getSwitchLoss,
  onSelect,
  onRetry,
}: InboxPickerProps) => {
  const tailwind = useTailwind();
  const isPane = useComposerVariant() === 'pane';
  const cardStyle = tailwind.style(
    'mx-2 mt-2 rounded-xl bg-white border-[0.5px] border-blackA-A6 overflow-hidden',
    isPane ? 'mx-4' : '',
  );
  const shadow = isPane
    ? null
    : {
        shadowColor: '#000',
        shadowOpacity: 0.08,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 4,
      };

  if (isLoading) {
    return (
      <View style={[cardStyle, shadow, tailwind.style('items-center py-6')]}>
        <Spinner size={20} />
      </View>
    );
  }
  if (loadFailed) {
    return (
      <Pressable
        onPress={onRetry}
        accessibilityRole="button"
        style={[cardStyle, shadow, tailwind.style('flex-row items-center gap-2 px-4 py-3.5')]}>
        <Icon icon={<RetryIcon stroke={tailwind.color('text-blue-800')} />} size={16} />
        <Text style={tailwind.style('flex-1 text-[15px] font-inter-420-20 text-blue-800')}>
          {i18n.t('NEW_CONVERSATION.INBOX_LOAD_ERROR')}
        </Text>
      </Pressable>
    );
  }
  if (inboxes.length === 0) {
    return (
      <View style={[cardStyle, shadow, tailwind.style('px-6 py-5')]}>
        <Text
          style={tailwind.style(
            'text-center text-[15px] leading-[20px] font-inter-420-20 text-gray-800',
          )}>
          {i18n.t('NEW_CONVERSATION.NO_INBOX')}
        </Text>
      </View>
    );
  }

  const firstName = contactName.split(/\s+/)[0] ?? contactName;
  const title = !isPane
    ? i18n.t('NEW_CONVERSATION.INBOXES')
    : selectedInboxId !== null
      ? i18n.t('NEW_CONVERSATION.SWITCH_INBOX')
      : i18n.t('NEW_CONVERSATION.INBOXES_FOR', { name: firstName });

  return (
    <View style={tailwind.style(isPane ? 'mt-3' : '')}>
      {isPane ? <SectionHeader title={title} /> : null}
      <View style={[cardStyle, shadow]}>
        {isPane ? null : <SectionHeader title={title} />}
        {inboxes.map((inbox, index) => {
          const loss = getSwitchLoss(inbox);
          const hint = [
            loss.template ? i18n.t('NEW_CONVERSATION.REMOVES_TEMPLATE') : '',
            loss.attachments ? i18n.t('NEW_CONVERSATION.REMOVES_ATTACHMENTS') : '',
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <InboxRow
              key={inbox.id}
              inbox={inbox}
              isSelected={inbox.id === selectedInboxId}
              hint={hint}
              isLast={index === inboxes.length - 1}
              onPress={onSelect}
            />
          );
        })}
      </View>
    </View>
  );
};
