import { useTailwind } from '@/theme/useTailwind';
import React from 'react';
import { Alert, View } from 'react-native';

import i18n from '@/i18n';

import { useComposerVariant } from '../composerVariant';
import type { NewConversationCompose } from '../useNewConversation';
import {
  MIN_CONTACT_SEARCH_LENGTH,
  type NewConversationInbox,
  canAttachFiles,
  getComposeMode,
  getCreatableContact,
  getInboxSwitchLoss,
  needsInboxSwitchConfirmation,
} from '../utils/newConversationUtils';
import { AttachmentChip } from './AttachmentChip';
import { CcBccFields } from './CcBccFields';
import { ContactSearchResults } from './ContactSearchResults';
import { InboxPicker } from './InboxPicker';
import { MessageField } from './MessageField';
import { RecipientField } from './RecipientField';
import { SubjectField } from './SubjectField';
import { TemplateSection } from './TemplateSection';
import { ViaField } from './ViaField';

type ComposerFormProps = {
  compose: NewConversationCompose;
  onOpenTemplatePicker?: () => void;
};

export const ComposerForm = ({ compose, onOpenTemplatePicker }: ComposerFormProps) => {
  const tailwind = useTailwind();
  const isPane = useComposerVariant() === 'pane';
  const { form } = compose;
  const mode = form.inbox ? getComposeMode(form.inbox) : null;
  const isEmail = mode === 'email';
  const hasKeptFields = Boolean(
    form.message.trim() || form.subject.trim() || form.ccEmails.trim() || form.bccEmails.trim(),
  );
  const isSearching =
    !form.contact && (compose.query.trim().length >= MIN_CONTACT_SEARCH_LENGTH || !hasKeptFields);
  const showCcBcc = compose.showCcBcc && (isEmail || (!form.contact && hasKeptFields));
  const cardStyle = isPane
    ? tailwind.style('mx-4 mt-3 rounded-xl bg-white overflow-hidden')
    : undefined;

  const handleSelectInbox = (inbox: NewConversationInbox) => {
    if (!needsInboxSwitchConfirmation(form, inbox.id)) {
      compose.selectInbox(inbox);
      return;
    }
    const loss = getInboxSwitchLoss(form, inbox.id);
    const message = [
      loss.template ? i18n.t('NEW_CONVERSATION.SWITCH_PROMPT.TEMPLATE') : '',
      loss.attachments ? i18n.t('NEW_CONVERSATION.SWITCH_PROMPT.ATTACHMENTS') : '',
    ]
      .filter(Boolean)
      .join(' ');
    Alert.alert(i18n.t('NEW_CONVERSATION.SWITCH_PROMPT.TITLE', { name: inbox.name }), message, [
      { text: i18n.t('NEW_CONVERSATION.SWITCH_PROMPT.CANCEL'), style: 'cancel' },
      {
        text: i18n.t('NEW_CONVERSATION.SWITCH_PROMPT.CONFIRM'),
        style: 'destructive',
        onPress: () => compose.selectInbox(inbox),
      },
    ]);
  };

  const renderMessage = () => {
    if (mode === 'template') {
      return (
        <TemplateSection
          templates={compose.templates}
          template={form.template}
          state={form.templateState}
          onSelect={compose.selectTemplate}
          onChange={compose.setTemplateState}
          onOpenPicker={onOpenTemplatePicker}
        />
      );
    }
    return (
      <View style={cardStyle}>
        <MessageField value={form.message} onChange={compose.setMessage} />
      </View>
    );
  };

  const renderAttachments = () => {
    if (!form.inbox || !canAttachFiles(form.inbox) || form.attachments.length === 0) return null;
    return (
      <View style={tailwind.style('gap-2 px-4 pt-1 pb-3', isPane ? 'pt-3' : '')}>
        {form.attachments.map((attachment, index) => (
          <AttachmentChip
            key={`${attachment.uri}-${index}`}
            attachment={attachment}
            onRemove={() => compose.removeAttachment(index)}
          />
        ))}
      </View>
    );
  };

  const recipient = (
    <RecipientField
      contact={form.contact}
      query={compose.query}
      isLocked={compose.entryContactLocked}
      isCreatingContact={compose.isCreatingContact}
      showCcBccLink={isEmail && !compose.showCcBcc}
      onChangeQuery={compose.changeQuery}
      onRemoveContact={compose.removeContact}
      onOpenCcBcc={compose.openCcBcc}
    />
  );

  if (isSearching) {
    return (
      <View>
        <View style={cardStyle}>{recipient}</View>
        <View style={cardStyle}>
          <ContactSearchResults
            query={compose.query}
            results={compose.results}
            status={compose.searchStatus}
            creatableContact={getCreatableContact(compose.query)}
            onSelect={compose.selectContact}
            onCreate={compose.createContact}
          />
        </View>
      </View>
    );
  }

  const showBody = !compose.isPickingInbox && (form.inbox !== null || !form.contact);

  return (
    <View>
      <View style={cardStyle}>
        {recipient}
        <ViaField
          inbox={form.inbox}
          hasContact={form.contact !== null}
          isListOpen={compose.isPickingInbox}
          onPress={compose.toggleInboxList}
        />
        {showCcBcc ? (
          <CcBccFields
            ccEmails={form.ccEmails}
            bccEmails={form.bccEmails}
            onChangeCc={compose.setCcEmails}
            onChangeBcc={compose.setBccEmails}
          />
        ) : null}
        {showBody && (isEmail || (!form.contact && form.subject.trim())) ? (
          <SubjectField value={form.subject} onChange={compose.setSubject} />
        ) : null}
      </View>
      {compose.isPickingInbox ? (
        <InboxPicker
          inboxes={compose.inboxOptions}
          selectedInboxId={form.inbox?.id ?? null}
          contactName={form.contact?.name ?? ''}
          isLoading={compose.isLoadingInboxes}
          loadFailed={compose.inboxLoadFailed}
          getSwitchLoss={inbox => getInboxSwitchLoss(form, inbox.id)}
          onSelect={handleSelectInbox}
          onRetry={compose.retryInboxes}
        />
      ) : null}
      {showBody ? renderMessage() : null}
      {showBody ? renderAttachments() : null}
    </View>
  );
};
