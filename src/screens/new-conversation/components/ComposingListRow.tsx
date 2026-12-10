import { useTailwind } from '@/theme/useTailwind';
import React from 'react';
import { Text, View } from 'react-native';

import { Icon } from '@/components-next';
import { useAppSelector } from '@/hooks';
import i18n from '@/i18n';
import { useSplitView } from '@/navigation/split/SplitViewContext';
import { selectAllInboxes } from '@/store/inbox/inboxSelectors';
import { ComposeIcon } from '@/svg-icons';

import { useComposeSession } from '../NewConversationSession';

export const ComposingListRow = () => {
  const tailwind = useTailwind();
  const split = useSplitView();
  const { session } = useComposeSession();
  const inboxes = useAppSelector(selectAllInboxes);

  if (!split?.composer) return null;

  const contactName = session?.contact
    ? session.contact.name || session.contact.email || session.contact.phoneNumber || ''
    : '';
  const inboxName = inboxes.find(inbox => inbox.id === session?.inboxId)?.name;
  const subtitle = contactName
    ? [i18n.t('NEW_CONVERSATION.TO_NAME', { name: contactName }), inboxName]
        .filter(Boolean)
        .join(' · ')
    : i18n.t('NEW_CONVERSATION.NO_RECIPIENT');

  return (
    <View
      accessibilityRole="text"
      accessibilityState={{ selected: true }}
      style={tailwind.style(
        'mx-1.5 my-1 flex-row items-center gap-3 rounded-[10px] bg-blue-100 px-2.5 py-2.5',
      )}>
      <View style={tailwind.style('h-9 w-9 rounded-full bg-blue-800 items-center justify-center')}>
        <Icon icon={<ComposeIcon stroke={tailwind.color('text-white')} />} size={16} />
      </View>
      <View style={tailwind.style('flex-1 gap-0.5')}>
        <Text
          numberOfLines={1}
          style={tailwind.style('text-[15px] leading-[20px] font-inter-580-24 text-blue-800')}>
          {i18n.t('NEW_CONVERSATION.TITLE')}
        </Text>
        <Text
          numberOfLines={1}
          style={tailwind.style('text-[13px] leading-[18px] font-inter-420-20 text-blue-800')}>
          {subtitle}
        </Text>
      </View>
    </View>
  );
};
