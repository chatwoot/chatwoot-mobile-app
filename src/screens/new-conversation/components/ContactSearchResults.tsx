import { useTailwind } from '@/theme/useTailwind';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icon, Spinner } from '@/components-next';
import i18n from '@/i18n';
import type { Contact } from '@/types';
import type { CreateContactPayload } from '@/store/contact/contactTypes';
import { UserIcon } from '@/svg-icons';

import type { SearchStatus } from '../NewConversationSession';
import { MIN_CONTACT_SEARCH_LENGTH } from '../utils/newConversationUtils';
import { ContactResultRow } from './ContactResultRow';
import { SectionHeader } from './SectionHeader';

type ContactSearchResultsProps = {
  query: string;
  results: Contact[];
  status: SearchStatus;
  creatableContact: CreateContactPayload | null;
  onSelect: (contact: Contact) => void;
  onCreate: (payload: CreateContactPayload) => void;
};

export const ContactSearchResults = ({
  query,
  results,
  status,
  creatableContact,
  onSelect,
  onCreate,
}: ContactSearchResultsProps) => {
  const tailwind = useTailwind();
  const noteStyle = tailwind.style(
    'px-4 pt-3 pb-1 text-[13px] leading-[18px] font-inter-420-20 text-gray-700',
  );

  if (query.trim().length < MIN_CONTACT_SEARCH_LENGTH) {
    return <Text style={noteStyle}>{i18n.t('NEW_CONVERSATION.SEARCH_HINT')}</Text>;
  }
  if (status === 'loading') {
    return (
      <View style={tailwind.style('items-center py-6')}>
        <Spinner size={20} />
      </View>
    );
  }
  if (results.length > 0) {
    return (
      <View>
        <SectionHeader title={i18n.t('NEW_CONVERSATION.CONTACTS')} />
        {results.map(contact => (
          <ContactResultRow key={contact.id} contact={contact} query={query} onPress={onSelect} />
        ))}
      </View>
    );
  }
  return (
    <View>
      <Text style={noteStyle}>{i18n.t('NEW_CONVERSATION.NO_RESULTS')}</Text>
      {creatableContact ? (
        <Pressable
          onPress={() => onCreate(creatableContact)}
          accessibilityRole="button"
          style={({ pressed }) =>
            tailwind.style('flex-row items-center gap-3 px-4 py-2.5', pressed ? 'bg-gray-100' : '')
          }>
          <View
            style={tailwind.style('h-8 w-8 rounded-full bg-blue-100 items-center justify-center')}>
            <Icon icon={<UserIcon stroke={tailwind.color('text-blue-800')} />} size={16} />
          </View>
          <Text
            numberOfLines={1}
            style={tailwind.style('flex-1 text-[15px] font-inter-420-20 text-blue-800')}>
            {i18n.t('NEW_CONVERSATION.CREATE_CONTACT', { value: '' })}
            <Text style={tailwind.style('font-inter-580-24')}>
              {creatableContact.email ?? creatableContact.phoneNumber ?? ''}
            </Text>
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
};
