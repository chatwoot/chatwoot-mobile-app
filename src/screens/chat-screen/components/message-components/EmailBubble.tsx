import { useTailwind } from '@/theme/useTailwind';
import React, { useMemo, useState } from 'react';
import { Animated, Pressable, Text } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { StackActions, useNavigation } from '@react-navigation/native';

import i18n from '@/i18n';
import { EmailMeta } from './EmailMeta';
import { Message } from '@/types';
import { MarkdownBubble } from './MarkdownBubble';
import { MessageAttachments } from './MessageAttachments';
import { useIsInDetailPane, useSplitView } from '@/navigation/split/SplitViewContext';
import {
  OPEN_FULL_EMAIL_MESSAGE,
  buildEmailHTML,
  buildEmailPreviewScript,
  buildEmailScript,
  getEmailHtml,
  getEmailStyle,
  isOutgoingMarkdownEmail,
  openEmailLink,
  shouldLoadEmailRequest,
  splitQuotedText,
} from '@/utils/emailUtils';

type EmailBubbleProps = {
  item: Message;
  variant: string;
  orientation?: string;
};

export const EmailBubble = (props: EmailBubbleProps) => {
  const tailwind = useTailwind();
  const navigation = useNavigation();
  const splitView = useSplitView();
  const isInDetailPane = useIsInDetailPane();
  const [webViewHeight, setWebViewHeight] = useState(1);
  const messageItem = props.item as Message;
  const { sender, contentAttributes, content } = messageItem;
  const isForwarded = !!contentAttributes?.forwardedMessageId;
  const linkLabel = i18n.t('CONVERSATION.EMAIL_HEADER.VIEW_FULL_EMAIL');

  const openFullEmail = () => {
    const params = { conversationId: messageItem.conversationId, messageId: messageItem.id };
    if (isInDetailPane && splitView) {
      splitView.openEmail(params);
      return;
    }
    navigation.dispatch(StackActions.push('EmailMessage', params));
  };

  const handleWebViewMessage = ({ nativeEvent }: WebViewMessageEvent) => {
    if (nativeEvent.data.includes(OPEN_FULL_EMAIL_MESSAGE)) {
      openFullEmail();
      return;
    }
    const height = Math.ceil(Number(nativeEvent.data));
    if (height > 0) {
      setWebViewHeight(height);
    }
  };

  const { reply, quoted } = isForwarded
    ? { reply: content, quoted: '' }
    : splitQuotedText(content || '', contentAttributes?.emailQuoteAppended);

  const emailHtml = getEmailHtml(messageItem);
  const emailStyle = getEmailStyle(messageItem, tailwind.isDark);
  const emailSource = useMemo(
    () => ({ html: buildEmailHTML(emailHtml, emailStyle) }),
    [emailHtml, emailStyle],
  );
  const emailScript = useMemo(
    () => buildEmailScript(isForwarded ? '' : buildEmailPreviewScript(linkLabel)),
    [isForwarded, linkLabel],
  );

  return (
    <React.Fragment>
      {contentAttributes && <EmailMeta {...{ contentAttributes, sender }} />}
      <Animated.View style={[tailwind.style('flex  w-full')]}>
        <Animated.View style={tailwind.style('w-full')}>
          {isOutgoingMarkdownEmail(messageItem) ? (
            <React.Fragment>
              <MarkdownBubble messageContent={reply} variant={props.variant} />
              {!!quoted && (
                <Pressable
                  accessibilityRole="button"
                  onPress={openFullEmail}
                  hitSlop={6}
                  style={tailwind.style('self-start py-1')}>
                  <Text style={tailwind.style('font-inter-medium-24 text-sm text-gray-700')}>
                    {linkLabel}
                  </Text>
                </Pressable>
              )}
            </React.Fragment>
          ) : (
            <WebView
              style={{
                width: '100%',
                height: webViewHeight,
                minWidth: '100%',
                backgroundColor: 'transparent',
              }}
              scrollEnabled={false}
              scalesPageToFit={false}
              showsVerticalScrollIndicator={false}
              showsHorizontalScrollIndicator={false}
              forceDarkOn={false}
              autoManageStatusBarEnabled={false}
              originWhitelist={['*']}
              source={emailSource}
              injectedJavaScriptBeforeContentLoaded={emailScript}
              injectedJavaScript={emailScript}
              onMessage={handleWebViewMessage}
              onShouldStartLoadWithRequest={shouldLoadEmailRequest}
              onOpenWindow={({ nativeEvent }) => openEmailLink(nativeEvent.targetUrl)}
            />
          )}
        </Animated.View>
        <MessageAttachments
          item={messageItem}
          variant={props.variant}
          orientation={props.orientation}
          mediaSize="thumbnail"
        />
      </Animated.View>
    </React.Fragment>
  );
};
