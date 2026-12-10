import { useTailwind } from '@/theme/useTailwind';
import React from 'react';
import { Pressable, Text } from 'react-native';

import { Icon } from '@/components-next';
import i18n from '@/i18n';
import { VALUE } from '@/screens/chat-screen/components/reply-box/emailHeadStyles';
import { ChevronDownIcon } from '@/svg-icons';
import { getChannelIcon } from '@/utils';

import { useComposerVariant } from '../composerVariant';
import type { NewConversationInbox } from '../utils/newConversationUtils';
import { FieldRow, fieldLabel } from './FieldRow';

type ViaFieldProps = {
  inbox: NewConversationInbox | null;
  hasContact: boolean;
  isListOpen: boolean;
  onPress: () => void;
};

export const ViaField = ({ inbox, hasContact, isListOpen, onPress }: ViaFieldProps) => {
  const tailwind = useTailwind();
  const isPane = useComposerVariant() === 'pane';
  const isChoosing = hasContact && !inbox;
  const linkStyle = tailwind.style('text-[15px] font-inter-medium-24 text-blue-800');

  const renderTrailing = () => {
    if (!hasContact) return null;
    if (isPane && inbox) {
      return (
        <Text style={linkStyle}>
          {i18n.t(isListOpen ? 'NEW_CONVERSATION.DONE' : 'NEW_CONVERSATION.CHANGE')}
        </Text>
      );
    }
    if (isPane) return null;
    return (
      <Icon
        icon={
          <ChevronDownIcon
            stroke={tailwind.color(isListOpen ? 'text-blue-800' : 'text-gray-700')}
          />
        }
        size={16}
        style={isListOpen ? { transform: [{ rotate: '180deg' }] } : undefined}
      />
    );
  };

  const label = !hasContact
    ? i18n.t('NEW_CONVERSATION.CHOOSE_CONTACT_FIRST')
    : (inbox?.name ?? i18n.t('NEW_CONVERSATION.CHOOSE_INBOX'));

  return (
    <Pressable
      onPress={onPress}
      disabled={!inbox}
      accessibilityRole="button"
      accessibilityLabel={`${i18n.t('NEW_CONVERSATION.VIA')}: ${label}`}
      accessibilityState={{ expanded: isListOpen, disabled: !inbox }}>
      <FieldRow
        label={fieldLabel('NEW_CONVERSATION.VIA')}
        focused={isListOpen && !isPane}
        trailing={renderTrailing()}>
        {inbox ? (
          <Icon icon={getChannelIcon(inbox.channelType, inbox.medium ?? '', '')} size={16} />
        ) : null}
        <Text
          numberOfLines={1}
          style={tailwind.style(
            'flex-1 py-[11px]',
            VALUE,
            !hasContact ? 'text-gray-600' : isChoosing ? 'text-blue-800' : '',
          )}>
          {label}
        </Text>
      </FieldRow>
    </Pressable>
  );
};
