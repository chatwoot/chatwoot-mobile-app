import { useTailwind } from '@/theme/useTailwind';
import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Icon, Spinner } from '@/components-next';
import i18n from '@/i18n';
import { VALUE } from '@/screens/chat-screen/components/reply-box/emailHeadStyles';
import type { NewConversationDraftContact } from '@/store/conversation/sendMessageSlice';
import { CloseIcon, LockIcon } from '@/svg-icons';

import { FieldRow, fieldLabel } from './FieldRow';

type RecipientFieldProps = {
  contact: NewConversationDraftContact | null;
  query: string;
  isLocked: boolean;
  isCreatingContact: boolean;
  showCcBccLink: boolean;
  onChangeQuery: (text: string) => void;
  onRemoveContact: () => void;
  onOpenCcBcc: () => void;
};

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join('');

export const RecipientField = ({
  contact,
  query,
  isLocked,
  isCreatingContact,
  showCcBccLink,
  onChangeQuery,
  onRemoveContact,
  onOpenCcBcc,
}: RecipientFieldProps) => {
  const tailwind = useTailwind();
  const [isFocused, setFocused] = useState(false);
  const blue = tailwind.color('text-blue-800');

  const renderValue = () => {
    if (isCreatingContact) {
      return (
        <View style={tailwind.style('flex-1 flex-row items-center gap-2 py-[11px]')}>
          <Spinner size={16} />
          <Text style={tailwind.style(VALUE, 'text-gray-700')}>
            {i18n.t('NEW_CONVERSATION.CREATING_CONTACT')}
          </Text>
        </View>
      );
    }
    if (contact) {
      const name = contact.name || contact.email || contact.phoneNumber || '';
      return (
        <View style={tailwind.style('flex-1 flex-row items-center py-1.5')}>
          <View
            style={tailwind.style(
              'flex-row items-center gap-1.5 rounded-full bg-blue-100 pl-1 pr-2 py-1 max-w-[85%]',
            )}>
            <View
              style={tailwind.style(
                'h-5 min-w-[20px] px-0.5 rounded-full bg-blue-200 items-center justify-center',
              )}>
              <Text style={tailwind.style('text-[9px] font-inter-semibold-20 text-blue-800')}>
                {initialsOf(name)}
              </Text>
            </View>
            <Text
              numberOfLines={1}
              style={tailwind.style(
                'shrink text-[15px] leading-[20px] font-inter-medium-24 text-blue-800',
              )}>
              {name}
            </Text>
            {isLocked ? (
              <Icon icon={<LockIcon stroke={blue} />} size={12} />
            ) : (
              <Pressable
                onPress={onRemoveContact}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={i18n.t('NEW_CONVERSATION.REMOVE_CONTACT')}>
                <Icon icon={<CloseIcon stroke={blue} />} size={12} />
              </Pressable>
            )}
          </View>
          {isLocked ? null : (
            <TextInput
              value=""
              onKeyPress={({ nativeEvent }) => {
                if (nativeEvent.key === 'Backspace') onRemoveContact();
              }}
              caretHidden
              accessibilityElementsHidden
              importantForAccessibility="no"
              style={tailwind.style('flex-1 py-2')}
            />
          )}
        </View>
      );
    }
    return (
      <TextInput
        value={query}
        onChangeText={onChangeQuery}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType={query.startsWith('+') ? 'phone-pad' : 'default'}
        placeholder={i18n.t('NEW_CONVERSATION.SEARCH_PLACEHOLDER')}
        placeholderTextColor={tailwind.color('text-gray-600')}
        accessibilityLabel={i18n.t('NEW_CONVERSATION.TO')}
        style={tailwind.style('flex-1 py-[11px] pr-2', VALUE)}
      />
    );
  };

  return (
    <FieldRow
      label={fieldLabel('NEW_CONVERSATION.TO')}
      focused={isFocused && !contact}
      trailing={
        showCcBccLink ? (
          <Pressable onPress={onOpenCcBcc} hitSlop={8} accessibilityRole="button">
            <Text style={tailwind.style('text-[15px] font-inter-medium-24 text-blue-800')}>
              {i18n.t('NEW_CONVERSATION.CC_BCC')}
            </Text>
          </Pressable>
        ) : null
      }>
      {renderValue()}
    </FieldRow>
  );
};
