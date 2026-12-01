import { useTailwind } from '@/theme/useTailwind';
import { useEffect, useRef } from 'react';
import PagerView, { PagerViewOnPageSelectedEvent } from 'react-native-pager-view';
import Animated, { runOnJS, useSharedValue } from 'react-native-reanimated';
import { SlaPillVisibilityContext } from './SlaPillVisibility';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import { ChatHeaderContainer } from './components';
import { ConversationActions } from './conversation-actions';

import { ReplyBoxContainer } from './components';
import { MessagesListContainer } from './components';
import { ChatWindowProvider, useChatWindowContext, useRefsContext } from '@/context';
import { TabBarExcludedScreenParamList } from '@/navigation/tabs/AppTabs';
import {
  selectConversationById,
  selectConversationError,
  selectConversationFetching,
} from '@/store/conversation/conversationSelectors';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { selectCurrentUserAccountId } from '@/store/auth/authSelectors';

import { notificationActions } from '@/store/notification/notificationAction';
import { MarkAsReadPayload } from '@/store/notification/notificationTypes';
import { PrimaryActorType } from '@/types/Notification';
import { assignableAgentActions } from '@/store/assignable-agent/assignableAgentActions';
import ActionBottomSheet from '@/navigation/tabs/ActionBottomSheet';
import { conversationActions } from '@/store/conversation/conversationActions';
import { TAB_BAR_HEIGHT } from '@/constants';
import { ErrorIcon } from '@/svg-icons';
import { Button } from '@/components-next';
import { ActivityIndicator, Pressable } from 'react-native';
import i18n from '@/i18n';
import { StackActions, useNavigation } from '@react-navigation/native';
import { MacrosList } from './components/macros/MacrosList';
import { WhatsAppTemplatesList } from './components/whatsapp-templates';
import { macroActions } from '@/store/macro/macroActions';
import { useIsInDetailPane, useSplitView } from '@/navigation/split/SplitViewContext';
import { IOS_DESIGN, useIsSplitLayout, useSideTabBarLayout } from '@/utils';
import { handOffToSplitView } from '@/navigation/split/splitHandoff';
import { ChatRefsProvider, SideToolbarProvider } from '@/context';
import { SideToolbarSlot } from '@/navigation/tabs/SideToolbarSlot';
import { PaneErrorState } from './PaneErrorState';

export const ChatWindow = (props: ChatScreenProps) => {
  const tailwind = useTailwind();
  return (
    <Animated.View style={tailwind.style('flex-1')}>
      <MessagesListContainer />
      <ReplyBoxContainer />
      <MacrosList conversationId={props.route.params.conversationId} />
      <WhatsAppTemplatesList conversationId={props.route.params.conversationId} />
    </Animated.View>
  );
};

type ChatScreenProps = NativeStackScreenProps<TabBarExcludedScreenParamList, 'ChatScreen'>;

const ConversationPagerView = (props: ChatScreenProps) => {
  const tailwind = useTailwind();
  const isInDetailPane = useIsInDetailPane();
  const { chatPagerView } = useRefsContext();
  const { setPagerViewIndex } = useChatWindowContext();
  const onPageSelected = (e: PagerViewOnPageSelectedEvent) => {
    setPagerViewIndex(e.nativeEvent.position);
  };
  const navigation = useNavigation();
  const { conversationId } = useChatWindowContext();
  const openActions = () =>
    navigation.dispatch(StackActions.push('ConversationActionsScreen', { conversationId }));
  const swipeToActions = Gesture.Pan()
    .activeOffsetX([-20, 10000])
    .failOffsetY([-12, 12])
    .onEnd(event => {
      if (event.translationX < -60 || event.velocityX < -500) runOnJS(openActions)();
    });
  const pager = (
    <PagerView
      ref={chatPagerView}
      orientation="horizontal"
      overdrag
      style={tailwind.style('flex-1')}
      scrollEnabled={!isInDetailPane && !IOS_DESIGN}
      initialPage={0}
      onPageSelected={onPageSelected}>
      <ChatWindow {...props} />
      <ConversationActions />
    </PagerView>
  );
  if (!IOS_DESIGN || isInDetailPane) return pager;
  return (
    <GestureDetector gesture={swipeToActions}>
      <Animated.View style={tailwind.style('flex-1')}>{pager}</Animated.View>
    </GestureDetector>
  );
};

const ChatScreenWrapper = (props: ChatScreenProps) => {
  const dispatch = useAppDispatch();
  const slaPillVisibility = useSharedValue(1);
  const { conversationId } = useChatWindowContext();
  const conversation = useAppSelector(state => selectConversationById(state, conversationId));

  const { meta: { sender: { name = '', thumbnail = '' } = {} } = {} } = conversation || {};
  const { inboxId } = conversation || {};

  useEffect(() => {
    const inboxIds = inboxId ? [inboxId] : [];
    if (inboxIds.length > 0) {
      dispatch(assignableAgentActions.fetchAgents({ inboxIds }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inboxId]);

  return (
    <SlaPillVisibilityContext.Provider value={slaPillVisibility}>
      <ChatHeaderContainer name={name || ''} imageSrc={{ uri: thumbnail || '' }} />
      <ConversationPagerView {...props} />
    </SlaPillVisibilityContext.Provider>
  );
};

const ChatScreen = (props: ChatScreenProps) => {
  const tailwind = useTailwind();
  const navigation = useNavigation();
  const isInDetailPane = useIsInDetailPane();
  const splitView = useSplitView();
  const sideTabBar = useSideTabBarLayout();
  const paneTopMargin = sideTabBar?.contentTopPadding ?? 0;
  const { conversationId, primaryActorId, primaryActorType } = props.route.params;
  const dispatch = useAppDispatch();

  const conversationError = useAppSelector(state => selectConversationError(state));
  const conversationFetching = useAppSelector(state => selectConversationFetching(state));
  const conversation = useAppSelector(state => selectConversationById(state, conversationId));
  const accountId = useAppSelector(selectCurrentUserAccountId);

  const fetchConversation = () => {
    dispatch(conversationActions.fetchConversation(conversationId));
  };

  // Refetch when the conversation or account changes, since a push can reuse this
  // screen with new params instead of remounting.
  useEffect(() => {
    if (!conversation) {
      fetchConversation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, accountId]);

  useEffect(() => {
    dispatch(macroActions.fetchMacros());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId]);

  useEffect(() => {
    if (primaryActorId && primaryActorType) {
      const payload: MarkAsReadPayload = {
        primaryActorId,
        primaryActorType: primaryActorType as PrimaryActorType,
      };
      dispatch(notificationActions.markAsRead(payload));
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primaryActorId, primaryActorType]);

  // Unfolding hands chat to split view.
  const isSplitLayout = useIsSplitLayout();
  const wasSplitLayout = useRef(isSplitLayout);
  useEffect(() => {
    const unfolded = !wasSplitLayout.current && isSplitLayout;
    wasSplitLayout.current = isSplitLayout;
    if (!unfolded || isInDetailPane || !navigation.isFocused()) return;
    const { routes } = props.navigation.getState();
    const previousRoute = routes[routes.length - 2];
    const contactParams =
      previousRoute?.name === 'ContactDetails'
        ? (previousRoute.params as TabBarExcludedScreenParamList['ContactDetails'])
        : undefined;
    const splitViewContactId = contactParams?.fromSplitView ? contactParams.contactId : undefined;
    handOffToSplitView(conversationId, splitViewContactId);
    // Pop next frame; option applies later.
    navigation.setOptions({ animation: 'none' });
    requestAnimationFrame(() => {
      if (splitViewContactId) navigation.dispatch(StackActions.pop(2));
      else if (navigation.canGoBack()) navigation.dispatch(StackActions.pop());
    });
  }, [isSplitLayout, conversationId, isInDetailPane, navigation, props.navigation]);

  const handleBackPress = () => {
    if (navigation.canGoBack()) {
      navigation.dispatch(StackActions.pop());
    } else {
      navigation.dispatch(StackActions.replace('Tab'));
    }
  };

  if (conversation) {
    const { messageId } = props.route.params;
    const screen = (
      <SafeAreaView
        edges={isInDetailPane ? ['top'] : ['top', 'left', 'right']}
        style={tailwind.style('flex-1 bg-white')}>
        {isInDetailPane || sideTabBar ? <Animated.View style={{ height: paneTopMargin }} /> : null}
        {/* Remount the chat subtree when the conversation or account changes so its
            account-scoped data (agents, teams, participants, canned responses) refetches. */}
        <ChatWindowProvider
          key={`${accountId}-${conversationId}`}
          conversationId={conversationId}
          messageId={messageId}>
          <ChatScreenWrapper {...props} />
        </ChatWindowProvider>
        <ActionBottomSheet />
      </SafeAreaView>
    );
    if (isInDetailPane) return screen;
    return (
      <ChatRefsProvider>
        {sideTabBar ? (
          <SideToolbarProvider>
            <Animated.View style={tailwind.style('flex-1')}>
              {screen}
              <SideToolbarSlot />
            </Animated.View>
          </SideToolbarProvider>
        ) : (
          screen
        )}
      </ChatRefsProvider>
    );
  }

  if (conversationFetching) {
    return (
      <Animated.View
        style={tailwind.style('flex-1 items-center justify-center', `pb-[${TAB_BAR_HEIGHT}px]`)}>
        <ActivityIndicator />
      </Animated.View>
    );
  }

  if (conversationError && isInDetailPane) {
    return (
      <PaneErrorState
        title={conversationError || i18n.t('CONVERSATION.NOT_FOUND.TITLE')}
        onRetry={fetchConversation}
        onClose={() => splitView?.closeConversation()}
      />
    );
  }

  if (conversationError && IOS_DESIGN) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={tailwind.style('flex-1 bg-gray-50')}>
        <PaneErrorState
          title={conversationError || i18n.t('CONVERSATION.NOT_FOUND.TITLE')}
          onRetry={fetchConversation}
          onClose={handleBackPress}
        />
      </SafeAreaView>
    );
  }

  if (conversationError) {
    return (
      <SafeAreaView
        edges={isInDetailPane ? ['top'] : ['top', 'left', 'right']}
        style={tailwind.style('flex-1 bg-white')}>
        <Animated.View
          style={tailwind.style(
            'flex-1 items-center justify-center gap-8 px-4',
            `pb-[${TAB_BAR_HEIGHT}px]`,
          )}>
          <ErrorIcon />
          <Animated.View style={tailwind.style('flex items-center justify-center gap-4')}>
            <Animated.Text
              style={tailwind.style(
                'text-2xl font-inter-420-20 text-gray-950 font-inter-semibold-20',
              )}>
              {conversationError || i18n.t('CONVERSATION.NOT_FOUND.TITLE')}
            </Animated.Text>
            <Animated.Text
              style={tailwind.style(
                'font-inter-normal-20 font-base leading-[18px] tracking-[0.32px] text-gray-950 text-center',
              )}>
              {i18n.t('CONVERSATION.NOT_FOUND.DESCRIPTION')}
            </Animated.Text>
          </Animated.View>
          <Animated.View style={tailwind.style('gap-8 w-full')}>
            <Button
              variant="primary"
              text={i18n.t('CONVERSATION.NOT_FOUND.RETRY')}
              handlePress={fetchConversation}
            />
            <Pressable
              style={tailwind.style('flex-row justify-center items-center')}
              onPress={handleBackPress}>
              <Animated.Text style={tailwind.style('text-base font-inter-medium-24 text-gray-900')}>
                {i18n.t('CONVERSATION.NOT_FOUND.BACK_TO_HOME')}
              </Animated.Text>
            </Pressable>
          </Animated.View>
        </Animated.View>
      </SafeAreaView>
    );
  }

  return (
    <Animated.View
      style={tailwind.style('flex-1 items-center justify-center', `pb-[${TAB_BAR_HEIGHT}px]`)}>
      <ActivityIndicator />
    </Animated.View>
  );
};

export default ChatScreen;
