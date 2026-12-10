import { useTailwind } from '@/theme/useTailwind';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components-next';
import { INBOX_TYPES } from '@/constants';
import { TickIcon } from '@/svg-icons';
import { getChannelIcon } from '@/utils';
import { isATwilioWhatsAppChannel } from '@/utils/inboxUtils';

import { getInboxAddress, type NewConversationInbox } from '../utils/newConversationUtils';

type InboxRowProps = {
  inbox: NewConversationInbox;
  isSelected: boolean;
  hint: string;
  isLast: boolean;
  onPress: (inbox: NewConversationInbox) => void;
};

const tileTint = (inbox: NewConversationInbox) => {
  if (inbox.channelType === INBOX_TYPES.WHATSAPP || isATwilioWhatsAppChannel(inbox)) {
    return 'bg-green-100';
  }
  if (inbox.channelType === INBOX_TYPES.EMAIL) return 'bg-blue-100';
  if (inbox.channelType === INBOX_TYPES.TWILIO || inbox.channelType === INBOX_TYPES.SMS) {
    return 'bg-violet-100';
  }
  if (inbox.channelType === INBOX_TYPES.API) return 'bg-amber-100';
  return 'bg-gray-100';
};

export const InboxRow = ({ inbox, isSelected, hint, isLast, onPress }: InboxRowProps) => {
  const tailwind = useTailwind();
  const address = getInboxAddress(inbox);

  return (
    <Pressable
      onPress={() => onPress(inbox)}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      style={({ pressed }) =>
        tailwind.style(
          'flex-row items-center gap-3 pl-3 pr-3',
          isSelected ? 'bg-blue-50' : '',
          pressed ? 'bg-gray-100' : '',
        )
      }>
      <View
        style={tailwind.style('h-8 w-8 rounded-lg items-center justify-center', tileTint(inbox))}>
        <Icon icon={getChannelIcon(inbox.channelType, inbox.medium ?? '', '')} size={16} />
      </View>
      <View
        style={tailwind.style(
          'flex-1 flex-row items-center gap-2 py-2.5',
          isLast ? '' : 'border-b-[0.5px] border-b-blackA-A6',
        )}>
        <View style={tailwind.style('flex-1 gap-0.5')}>
          <Text
            numberOfLines={1}
            style={tailwind.style('text-[15px] leading-[20px] font-inter-medium-24 text-gray-950')}>
            {inbox.name}
          </Text>
          {address || hint ? (
            <Text
              numberOfLines={1}
              style={tailwind.style('text-[13px] leading-[18px] font-inter-420-20 text-gray-700')}>
              {address}
              {address && hint ? ' · ' : ''}
              {hint ? <Text style={tailwind.style('text-amber-700')}>{hint}</Text> : null}
            </Text>
          ) : null}
        </View>
        {isSelected ? (
          <Icon icon={<TickIcon stroke={tailwind.color('text-blue-800')} />} size={18} />
        ) : null}
      </View>
    </Pressable>
  );
};
