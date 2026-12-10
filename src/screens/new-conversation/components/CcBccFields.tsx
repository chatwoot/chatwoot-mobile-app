import { useTailwind } from '@/theme/useTailwind';
import React from 'react';
import { TextInput } from 'react-native';

import i18n from '@/i18n';
import { VALUE } from '@/screens/chat-screen/components/reply-box/emailHeadStyles';

import { FieldRow, fieldLabel } from './FieldRow';

type CcBccFieldsProps = {
  ccEmails: string;
  bccEmails: string;
  onChangeCc: (value: string) => void;
  onChangeBcc: (value: string) => void;
};

export const CcBccFields = ({ ccEmails, bccEmails, onChangeCc, onChangeBcc }: CcBccFieldsProps) => {
  const tailwind = useTailwind();
  const inputStyle = tailwind.style('flex-1 py-[11px] pr-2', VALUE);
  const placeholder = i18n.t('NEW_CONVERSATION.EMAILS_PLACEHOLDER');
  const placeholderColor = tailwind.color('text-gray-600');
  return (
    <>
      <FieldRow label={fieldLabel('NEW_CONVERSATION.CC')}>
        <TextInput
          value={ccEmails}
          onChangeText={onChangeCc}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          placeholder={placeholder}
          placeholderTextColor={placeholderColor}
          accessibilityLabel={i18n.t('NEW_CONVERSATION.CC')}
          style={inputStyle}
        />
      </FieldRow>
      <FieldRow label={fieldLabel('NEW_CONVERSATION.BCC')}>
        <TextInput
          value={bccEmails}
          onChangeText={onChangeBcc}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          placeholder={placeholder}
          placeholderTextColor={placeholderColor}
          accessibilityLabel={i18n.t('NEW_CONVERSATION.BCC')}
          style={inputStyle}
        />
      </FieldRow>
    </>
  );
};
