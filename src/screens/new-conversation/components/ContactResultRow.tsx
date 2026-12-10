import { useTailwind } from '@/theme/useTailwind';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { Avatar, Icon } from '@/components-next';
import type { Contact } from '@/types';
import { MailIcon, PhoneIcon } from '@/svg-icons';

import { HighlightedText } from '@/screens/search/components/shared/HighlightedText';

type ContactResultRowProps = {
  contact: Contact;
  query: string;
  onPress: (contact: Contact) => void;
};

export const ContactResultRow = ({ contact, query, onPress }: ContactResultRowProps) => {
  const tailwind = useTailwind();
  const name = contact.name || contact.email || contact.phoneNumber || '';
  const details = [contact.email, contact.phoneNumber].filter(Boolean).join(' · ');
  const iconColor = tailwind.color('text-gray-700');

  return (
    <Pressable
      onPress={() => onPress(contact)}
      accessibilityRole="button"
      accessibilityLabel={details ? `${name}, ${details}` : name}
      style={({ pressed }) =>
        tailwind.style('flex-row items-center gap-3 pl-4 pr-4 py-2', pressed ? 'bg-gray-100' : '')
      }>
      <Avatar
        size="md"
        name={name}
        src={contact.thumbnail ? { uri: contact.thumbnail } : undefined}
      />
      <View style={tailwind.style('flex-1 gap-0.5')}>
        <HighlightedText
          text={name}
          searchQuery={query}
          numberOfLines={1}
          style={tailwind.style('text-base leading-[22px] font-inter-420-20 text-gray-950')}
          highlightStyle={tailwind.style('text-blue-800')}
        />
        {details ? (
          <Text
            numberOfLines={1}
            style={tailwind.style('text-[13px] leading-[18px] font-inter-420-20 text-gray-700')}>
            {details}
          </Text>
        ) : null}
      </View>
      <View style={tailwind.style('flex-row items-center gap-2')} importantForAccessibility="no">
        {contact.phoneNumber ? <Icon icon={<PhoneIcon stroke={iconColor} />} size={16} /> : null}
        {contact.email ? <Icon icon={<MailIcon stroke={iconColor} />} size={16} /> : null}
      </View>
    </Pressable>
  );
};
