import React, { useEffect, useRef } from 'react';
import { Keyboard, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  type RouteProp,
  StackActions,
  UNSTABLE_usePreventRemove as usePreventRemove,
  useNavigation,
  useRoute,
} from '@react-navigation/native';

import { GlassToastHost } from '@/components-next/toast';
import { handOffComposerToSplitView, handOffToSplitView } from '@/navigation/split/splitHandoff';
import type { TabBarExcludedScreenParamList } from '@/navigation/tabs/AppTabs';
import { useTailwind } from '@/theme/useTailwind';
import { useIsSplitLayout } from '@/utils';

import { ComposerForm } from './components/ComposerForm';
import { NewConversationHeader } from './components/NewConversationHeader';
import {
  type ComposeSessionPatch,
  type ComposeSessionState,
  useComposeSession,
} from './NewConversationSession';
import { useNewConversation } from './useNewConversation';
import { confirmLeave } from './utils/confirmLeave';
import { canAttachFiles } from './utils/newConversationUtils';

type SheetComposerProps = {
  session: ComposeSessionState;
  update: (patch: ComposeSessionPatch) => void;
  end: () => void;
};

const SheetComposer = ({ session, update, end }: SheetComposerProps) => {
  const tailwind = useTailwind();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const isSplit = useIsSplitLayout();
  const compose = useNewConversation(session, update);
  const { form } = compose;
  const isLeaving = useRef(false);

  usePreventRemove(compose.hasContent || compose.isSending, ({ data }) => {
    if (isLeaving.current) {
      navigation.dispatch(data.action);
      return;
    }
    confirmLeave(compose, () => {
      isLeaving.current = true;
      end();
      navigation.dispatch(data.action);
    });
  });

  useEffect(() => {
    if (!isSplit || isLeaving.current) return;
    isLeaving.current = true;
    navigation.setOptions({ animation: 'fade' });
    handOffComposerToSplitView(session.entryContactId);
    requestAnimationFrame(() => {
      if (navigation.isFocused()) navigation.dispatch(StackActions.pop());
    });
  }, [isSplit, session.entryContactId, navigation]);

  const close = () => {
    if (!compose.hasContent) {
      isLeaving.current = true;
      end();
    }
    navigation.dispatch(StackActions.pop());
  };

  const handleSend = async () => {
    Keyboard.dismiss();
    const conversationId = await compose.send();
    if (conversationId === null) return;
    isLeaving.current = true;
    end();
    if (isSplit) {
      handOffToSplitView(conversationId);
      navigation.dispatch(StackActions.pop());
      return;
    }
    navigation.dispatch(StackActions.replace('ChatScreen', { conversationId }));
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={tailwind.style('flex-1 bg-white')}>
      <NewConversationHeader
        canSend={compose.canSend}
        isSending={compose.isSending}
        canAttach={form.inbox !== null && canAttachFiles(form.inbox)}
        onClose={close}
        onSend={handleSend}
        onAttach={compose.addAttachments}
      />
      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <ComposerForm compose={compose} />
      </KeyboardAwareScrollView>
      <GlassToastHost />
    </SafeAreaView>
  );
};

const NewConversationScreen = () => {
  const tailwind = useTailwind();
  const route = useRoute<RouteProp<TabBarExcludedScreenParamList, 'NewConversation'>>();
  const contactId = route.params?.contactId;
  const { session, start, end, update } = useComposeSession();

  useEffect(() => {
    start(contactId);
  }, [start, contactId]);

  if (!session || session.entryContactId !== contactId) {
    return <View style={tailwind.style('flex-1 bg-white')} />;
  }
  return <SheetComposer session={session} update={update} end={end} />;
};

export default NewConversationScreen;
