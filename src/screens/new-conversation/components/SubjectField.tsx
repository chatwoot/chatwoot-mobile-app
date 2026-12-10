import { useTailwind } from '@/theme/useTailwind';
import React from 'react';
import { TextInput } from 'react-native';

import i18n from '@/i18n';
import { VALUE } from '@/screens/chat-screen/components/reply-box/emailHeadStyles';

import { FieldRow, fieldLabel } from './FieldRow';

type SubjectFieldProps = {
  value: string;
  onChange: (value: string) => void;
};

export const SubjectField = ({ value, onChange }: SubjectFieldProps) => {
  const tailwind = useTailwind();
  return (
    <FieldRow label={fieldLabel('NEW_CONVERSATION.SUBJECT')} required>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={i18n.t('NEW_CONVERSATION.SUBJECT_PLACEHOLDER')}
        placeholderTextColor={tailwind.color('text-gray-600')}
        accessibilityLabel={i18n.t('NEW_CONVERSATION.SUBJECT')}
        style={tailwind.style('flex-1 py-[11px] pr-2', VALUE)}
      />
    </FieldRow>
  );
};
