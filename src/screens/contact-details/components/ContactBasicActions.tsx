import React, { useMemo, useRef } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { Icon, IconButton } from '@/components-next';

import { ChatIcon, MailIcon, PhoneIcon } from '@/svg-icons';
import { useTailwind } from '@/theme/useTailwind';
import { IOS_DESIGN, useHaptic, useScaleAnimation } from '@/utils';
import i18n from '@/i18n';
import { openNumber, openEmail } from '@/utils/urlUtils';
import { useIsInContactPane, useSplitView } from '@/navigation/split/SplitViewContext';
import { useAppDispatch, useAppSelector } from '@/hooks';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { TabBarExcludedScreenParamList } from '@/navigation/tabs/AppTabs';
import type { SheetRef } from '@/components-next/common/sheet/Sheet';
import { selectAllInboxes } from '@/store/inbox/inboxSelectors';
import {
  selectHasActiveCall,
  selectHasIncomingCall,
  selectPlacingCall,
} from '@/store/call/callSelectors';
import type { CallerSnapshot } from '@/store/call/callTypes';
import { placeOutboundCall } from '@/utils/placeOutboundCall';

import { buildContactCallOptions, type ContactCallOption } from '../utils/contactCallOptions';
import { ContactCallSheet } from './ContactCallSheet';

type ContactOption = {
  key: 'message' | 'email' | 'call';
  label: string;
  icon: React.ReactElement;
  onPress: () => void;
  disabled?: boolean;
};

type ContactOptionProps = {
  option: ContactOption;
};

const ContactOptionComponent = (props: ContactOptionProps) => {
  const tailwind = useTailwind();
  const isInContactPane = useIsInContactPane() || IOS_DESIGN;
  const { option } = props;
  const { onPress: handleOptionPress, disabled = false } = option;

  const { handlers, animatedStyle } = useScaleAnimation();
  const hapticSelection = useHaptic();

  const handleOnPress = () => {
    hapticSelection?.();
    handleOptionPress?.();
  };

  return (
    <Animated.View style={[tailwind.style('flex-1'), animatedStyle]}>
      <Pressable
        style={({ pressed }) => [
          tailwind.style(
            'flex items-center justify-center w-full rounded-xl py-3',
            isInContactPane ? 'bg-white' : 'bg-gray-50',
            pressed ? 'bg-gray-100' : '',
            disabled ? 'opacity-40' : '',
          ),
        ]}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        onPress={handleOnPress}
        {...handlers}>
        <Icon icon={option.icon} size={24} />
        <Animated.Text
          numberOfLines={1}
          style={tailwind.style(
            'text-cxs font-inter-medium-24 leading-[15px] tracking-[0.32px] text-center text-blue-800 pt-2',
          )}>
          {option.label}
        </Animated.Text>
      </Pressable>
    </Animated.View>
  );
};

type ContactBasicActionsProps = {
  phoneNumber?: string;
  email?: string;
  contactId?: number;
  conversation?: { id: number; inboxId?: number } | null;
  caller?: CallerSnapshot | null;
  style?: StyleProp<ViewStyle>;
};

export const ContactBasicActions = (props: ContactBasicActionsProps) => {
  const tailwind = useTailwind();
  const isInContactPane = useIsInContactPane() || IOS_DESIGN;
  const { phoneNumber, email, contactId, conversation, caller, style } = props;
  const dispatch = useAppDispatch();
  const navigation = useNavigation<NativeStackNavigationProp<TabBarExcludedScreenParamList>>();
  const splitView = useSplitView();
  const inboxes = useAppSelector(selectAllInboxes);
  const callSheetRef = useRef<SheetRef>(null);
  const selectedOptionRef = useRef<ContactCallOption | null>(null);
  const hasActiveCall = useAppSelector(selectHasActiveCall);
  const hasIncomingCall = useAppSelector(selectHasIncomingCall);
  const placingCall = useAppSelector(selectPlacingCall);
  const isCallDisabled = hasActiveCall || hasIncomingCall || !!placingCall;

  const callOptions = useMemo(
    () =>
      contactId
        ? buildContactCallOptions(inboxes, conversation, !!phoneNumber)
        : phoneNumber
          ? [{ type: 'dialer' } as ContactCallOption]
          : [],
    [contactId, inboxes, conversation, phoneNumber],
  );

  const callThrough = (option: ContactCallOption) => {
    if (option.type === 'dialer') {
      if (phoneNumber) openNumber({ phoneNumber });
      return;
    }
    placeOutboundCall(dispatch, {
      provider: option.provider,
      inboxId: option.inbox.id,
      conversationId: option.conversationId,
      contactId,
      caller,
    });
  };

  const onCallPress = () => {
    if (isCallDisabled) return;
    if (callOptions.length > 1) {
      callSheetRef.current?.present();
      return;
    }
    if (callOptions[0]) callThrough(callOptions[0]);
  };

  // Native sheets otherwise cover call screens.
  const onCallOptionSelect = (option: ContactCallOption) => {
    selectedOptionRef.current = option;
    callSheetRef.current?.dismiss();
  };

  const onCallSheetDismiss = () => {
    const option = selectedOptionRef.current;
    selectedOptionRef.current = null;
    if (option) callThrough(option);
  };

  const callSheet =
    callOptions.length > 1 ? (
      <ContactCallSheet
        ref={callSheetRef}
        options={callOptions}
        onSelect={onCallOptionSelect}
        onDismiss={onCallSheetDismiss}
      />
    ) : null;

  const onEmailPress = () => {
    if (!email) {
      return;
    }
    openEmail({ email });
  };

  const onMessagePress = () => {
    if (!contactId) return;
    if (splitView) {
      splitView.openComposer(contactId);
      return;
    }
    navigation.navigate('NewConversation', { contactId });
  };

  const iconColor = tailwind.color('bg-blue-800');
  const canCall = callOptions.length > 0;
  const options: ContactOption[] = [];
  if (contactId && (email || phoneNumber)) {
    options.push({
      key: 'message',
      label: i18n.t('CONTACT_DETAILS.MESSAGE'),
      icon: <ChatIcon strokeWidth={2} stroke={iconColor} />,
      onPress: onMessagePress,
    });
  }
  if (email) {
    options.push({
      key: 'email',
      label: i18n.t('CONTACT_DETAILS.EMAIL'),
      icon: <MailIcon strokeWidth={2} stroke={iconColor} />,
      onPress: onEmailPress,
    });
  }
  if (canCall) {
    options.push({
      key: 'call',
      label: i18n.t('CONTACT_DETAILS.CALL'),
      icon: <PhoneIcon strokeWidth={2} stroke={iconColor} />,
      onPress: onCallPress,
      disabled: isCallDisabled,
    });
  }

  if (options.length === 0) {
    return null;
  }

  if (options.length === 1) {
    const [option] = options;
    return (
      <Animated.View style={style}>
        <IconButton
          text={option.label}
          variant="secondary"
          secondaryBackground={isInContactPane ? 'bg-white' : undefined}
          handlePress={option.onPress}
          disabled={option.disabled}
          icon={option.key === 'call' ? undefined : option.icon}
        />
        {callSheet}
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[tailwind.style('flex flex-row justify-between gap-1'), style]}>
      {options.map(option => (
        <ContactOptionComponent key={option.key} option={option} />
      ))}
      {callSheet}
    </Animated.View>
  );
};
