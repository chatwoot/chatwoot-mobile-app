import { useTailwind } from '@/theme/useTailwind';
import React from 'react';
import { TextInput } from 'react-native';

import i18n from '@/i18n';
import { VALUE } from '@/screens/chat-screen/components/reply-box/emailHeadStyles';

type MessageFieldProps = {
  value: string;
  onChange: (value: string) => void;
};

export const MessageField = ({ value, onChange }: MessageFieldProps) => {
  const tailwind = useTailwind();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      multiline
      textAlignVertical="top"
      placeholder={i18n.t('NEW_CONVERSATION.MESSAGE_PLACEHOLDER')}
      placeholderTextColor={tailwind.color('text-gray-600')}
      accessibilityLabel={i18n.t('NEW_CONVERSATION.MESSAGE_PLACEHOLDER')}
      style={tailwind.style('min-h-[160px] px-4 pt-3 pb-3', VALUE)}
    />
  );
};
