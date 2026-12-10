import { useTailwind } from '@/theme/useTailwind';
import React, { useMemo, useState } from 'react';
import Animated from 'react-native-reanimated';

import { Sheet } from '@/components-next/common/sheet/Sheet';
import { useRefsContext } from '@/context';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { NormalizedTemplate, TemplateSendParams } from '@/types';
import { selectConversationById } from '@/store/conversation/conversationSelectors';
import { selectInboxById } from '@/store/inbox/inboxSelectors';
import { selectUserId, selectUserThumbnail } from '@/store/auth/authSelectors';
import { conversationActions } from '@/store/conversation/conversationActions';
import { getTemplatesForInbox } from '@/utils/messageTemplateUtils';

import TemplatePicker from './TemplatePicker';
import WhatsAppTemplateForm from './WhatsAppTemplateForm';

type WhatsAppTemplatesListProps = {
  conversationId: number;
};

export const WhatsAppTemplatesList = ({ conversationId }: WhatsAppTemplatesListProps) => {
  const tailwind = useTailwind();
  const dispatch = useAppDispatch();
  const { whatsAppTemplatesSheetRef } = useRefsContext();
  const [selectedTemplate, setSelectedTemplate] = useState<NormalizedTemplate | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const conversation = useAppSelector(state => selectConversationById(state, conversationId));
  const inboxId = conversation?.inboxId;
  const inbox = useAppSelector(state => (inboxId ? selectInboxById(state, inboxId) : undefined));
  const userId = useAppSelector(selectUserId);
  const userThumbnail = useAppSelector(selectUserThumbnail);

  const templates = useMemo(() => getTemplatesForInbox(inbox), [inbox]);

  const resetLocalState = () => {
    setSelectedTemplate(null);
    setSearchQuery('');
  };

  const handleClose = () => {
    resetLocalState();
    whatsAppTemplatesSheetRef.current?.dismiss();
  };

  const handleSend = ({
    message,
    templateParams,
  }: {
    message: string;
    templateParams: TemplateSendParams;
  }) => {
    dispatch(
      conversationActions.sendMessage({
        conversationId,
        message,
        private: false,
        templateParams,
        sender: {
          id: userId ?? 0,
          thumbnail: userThumbnail ?? '',
        },
      }),
    );
    handleClose();
  };

  return (
    <Animated.View>
      <Sheet
        ref={whatsAppTemplatesSheetRef}
        detents={[0.85]}
        scrollable
        onDismiss={resetLocalState}>
        <Animated.View style={tailwind.style('flex-1 pt-4')}>
          {selectedTemplate ? (
            <WhatsAppTemplateForm
              template={selectedTemplate}
              onBack={() => setSelectedTemplate(null)}
              onSend={handleSend}
            />
          ) : (
            <TemplatePicker
              templates={templates}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelect={setSelectedTemplate}
            />
          )}
        </Animated.View>
      </Sheet>
    </Animated.View>
  );
};

export default WhatsAppTemplatesList;
