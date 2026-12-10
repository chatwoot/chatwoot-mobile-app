import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, View } from 'react-native';
import type { Asset } from 'react-native-image-picker';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { Icon } from '@/components-next';
import { LargeHeaderTitle } from '@/components-next/side-toolbar/LargeHeaderTitle';
import { SideToolbarButton } from '@/components-next/side-toolbar/SideToolbarButton';
import { GlassToastHost } from '@/components-next/toast';
import { useSideToolbar } from '@/context';
import i18n from '@/i18n';
import { useSplitView } from '@/navigation/split/SplitViewContext';
import { TemplatePicker } from '@/screens/chat-screen/components/whatsapp-templates';
import { AddIcon, ChevronDownIcon, CloseIcon, PaperPlaneIcon } from '@/svg-icons';
import { useTailwind } from '@/theme/useTailwind';
import type { NormalizedTemplate } from '@/types';
import { useSideTabBarLayout } from '@/utils';

import { ComposerVariantContext } from './composerVariant';
import { ComposerForm } from './components/ComposerForm';
import { AttachmentMenu } from './components/AttachmentMenu';
import {
  type ComposeSessionPatch,
  type ComposeSessionState,
  useComposeSession,
} from './NewConversationSession';
import { type NewConversationCompose, useNewConversation } from './useNewConversation';
import { confirmLeave } from './utils/confirmLeave';
import { canAttachFiles } from './utils/newConversationUtils';

type PaneComposerProps = {
  session: ComposeSessionState;
  update: (patch: ComposeSessionPatch) => void;
  end: () => void;
};

const PaneComposer = ({ session, update, end }: PaneComposerProps) => {
  const tailwind = useTailwind();
  const split = useSplitView();
  const sideTabBar = useSideTabBarLayout();
  const compose = useNewConversation(session, update);
  const composeRef = useRef<NewConversationCompose>(compose);
  composeRef.current = compose;
  const [isPickingTemplate, setPickingTemplate] = useState(false);
  const [templateQuery, setTemplateQuery] = useState('');
  const { form } = compose;
  const canAttach = form.inbox !== null && canAttachFiles(form.inbox);

  useEffect(() => {
    if (!split) return;
    split.setComposerLeaveGuard(proceed =>
      confirmLeave(composeRef.current, () => {
        end();
        proceed();
      }),
    );
    return () => split.setComposerLeaveGuard(null);
  }, [split, end]);

  const actions = useRef<{
    close: () => void;
    send: () => void;
    attach: (assets: Asset[]) => void;
  }>({ close: () => undefined, send: () => undefined, attach: () => undefined });
  actions.current.attach = compose.addAttachments;
  actions.current.close = () => {
    confirmLeave(compose, () => {
      end();
      split?.closeComposer();
    });
  };
  actions.current.send = async () => {
    Keyboard.dismiss();
    const conversationId = await compose.send();
    if (conversationId === null) return;
    split?.setComposerLeaveGuard(null);
    end();
    split?.openConversation(conversationId);
  };

  const toolbarItems = useMemo(
    () => (
      <>
        <SideToolbarButton
          icon={<CloseIcon stroke={tailwind.color('text-gray-950')} />}
          onPress={() => actions.current.close()}
          disabled={compose.isSending}
          accessibilityLabel={i18n.t('NEW_CONVERSATION.CLOSE')}
        />
        {canAttach ? (
          <AttachmentMenu onAdd={assets => actions.current.attach(assets)}>
            <SideToolbarButton
              icon={<AddIcon stroke={tailwind.color('text-gray-950')} />}
              accessibilityLabel={i18n.t('NEW_CONVERSATION.ATTACH')}
            />
          </AttachmentMenu>
        ) : null}
        <SideToolbarButton
          icon={
            compose.isSending ? (
              <ActivityIndicator size="small" color={tailwind.color('text-blue-800')} />
            ) : (
              <PaperPlaneIcon
                stroke={tailwind.color(compose.canSend ? 'text-blue-800' : 'text-gray-500')}
              />
            )
          }
          onPress={() => actions.current.send()}
          disabled={!compose.canSend || compose.isSending}
          iconSize={20}
          accessibilityLabel={i18n.t('NEW_CONVERSATION.SEND')}
        />
      </>
    ),
    [tailwind, compose.isSending, compose.canSend, canAttach],
  );
  useSideToolbar(toolbarItems);

  const selectTemplate = (template: NormalizedTemplate) => {
    compose.selectTemplate(template);
    setPickingTemplate(false);
    setTemplateQuery('');
  };

  const topPadding = sideTabBar?.contentTopPadding ?? 0;

  if (isPickingTemplate) {
    return (
      <View style={[tailwind.style('flex-1 bg-gray-50'), { paddingTop: topPadding }]}>
        <View style={tailwind.style('flex-row items-center gap-2 px-3 pt-1 pb-2')}>
          <Pressable
            onPress={() => setPickingTemplate(false)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={i18n.t('NEW_CONVERSATION.BACK')}
            style={tailwind.style('h-9 w-9 items-center justify-center')}>
            <Icon
              icon={<ChevronDownIcon stroke={tailwind.color('text-gray-950')} />}
              size={20}
              style={{ transform: [{ rotate: '90deg' }] }}
            />
          </Pressable>
          <LargeHeaderTitle title={i18n.t('NEW_CONVERSATION.TEMPLATES')} />
        </View>
        <TemplatePicker
          templates={compose.templates}
          searchQuery={templateQuery}
          onSearchChange={setTemplateQuery}
          onSelect={selectTemplate}
        />
      </View>
    );
  }

  return (
    <View style={[tailwind.style('flex-1 bg-gray-50'), { paddingTop: topPadding }]}>
      <View style={tailwind.style('flex-row px-4 pt-1 pb-1')}>
        <LargeHeaderTitle title={i18n.t('NEW_CONVERSATION.TITLE')} />
      </View>
      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={tailwind.style('pb-8')}>
        <ComposerForm compose={compose} onOpenTemplatePicker={() => setPickingTemplate(true)} />
      </KeyboardAwareScrollView>
      <GlassToastHost />
    </View>
  );
};

export const NewConversationPane = ({ contactId }: { contactId?: number }) => {
  const tailwind = useTailwind();
  const { session, start, end, update } = useComposeSession();

  useEffect(() => {
    start(contactId);
  }, [start, contactId]);

  if (!session || session.entryContactId !== contactId) {
    return <View style={tailwind.style('flex-1 bg-gray-50')} />;
  }
  return (
    <ComposerVariantContext.Provider value="pane">
      <PaneComposer session={session} update={update} end={end} />
    </ComposerVariantContext.Provider>
  );
};
