import { useTailwind } from '@/theme/useTailwind';
import React from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';
import type { Asset } from 'react-native-image-picker';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';

import { Icon } from '@/components-next';
import { GlassCircleButton, SIZE } from '@/components-next/side-toolbar/GlassCircleButton';
import { LargeHeaderTitle } from '@/components-next/side-toolbar/LargeHeaderTitle';
import i18n from '@/i18n';
import { AddIcon, CloseIcon, PaperPlaneIcon } from '@/svg-icons';
import { IOS_DESIGN } from '@/utils';

import { AttachmentMenu } from './AttachmentMenu';

const useLiquidGlass = Platform.OS === 'ios' && isLiquidGlassAvailable();

type NewConversationHeaderProps = {
  canSend: boolean;
  isSending: boolean;
  canAttach: boolean;
  onClose: () => void;
  onSend: () => void;
  onAttach: (assets: Asset[]) => void;
};

type ActionProps = {
  canSend: boolean;
  isSending: boolean;
  onSend: () => void;
  size: number;
};

const SendAction = ({ canSend, isSending, onSend, size }: ActionProps) => {
  const tailwind = useTailwind();
  return (
    <Pressable
      onPress={onSend}
      disabled={!canSend || isSending}
      accessibilityRole="button"
      accessibilityLabel={i18n.t('NEW_CONVERSATION.SEND')}
      accessibilityState={{ disabled: !canSend || isSending, busy: isSending }}
      style={[tailwind.style('items-center justify-center'), { width: size, height: size }]}>
      {isSending ? (
        <ActivityIndicator size="small" color={tailwind.color('text-blue-800')} />
      ) : (
        <Icon
          icon={
            <PaperPlaneIcon stroke={tailwind.color(canSend ? 'text-blue-800' : 'text-gray-500')} />
          }
          size={20}
        />
      )}
    </Pressable>
  );
};

const AttachAction = ({
  onAttach,
  size,
}: {
  onAttach: (assets: Asset[]) => void;
  size: number;
}) => {
  const tailwind = useTailwind();
  return (
    <AttachmentMenu onAdd={onAttach}>
      <View style={[tailwind.style('items-center justify-center'), { width: size, height: size }]}>
        <Icon icon={<AddIcon stroke={tailwind.color('text-gray-950')} />} size={20} />
      </View>
    </AttachmentMenu>
  );
};

const GlassCapsule = ({ children }: { children: React.ReactNode }) => {
  const tailwind = useTailwind();
  return (
    <View style={tailwind.style(`h-[${SIZE}px] flex-row items-center px-0.5`)}>
      {useLiquidGlass ? (
        <GlassView
          colorScheme={tailwind.isDark ? 'dark' : 'light'}
          glassEffectStyle="regular"
          isInteractive
          style={[tailwind.style('absolute inset-0'), { borderRadius: SIZE / 2 }]}
        />
      ) : (
        <View style={tailwind.style('absolute inset-0 rounded-full bg-gray-100')} />
      )}
      {children}
    </View>
  );
};

export const NewConversationHeader = ({
  canSend,
  isSending,
  canAttach,
  onClose,
  onSend,
  onAttach,
}: NewConversationHeaderProps) => {
  const tailwind = useTailwind();
  const title = i18n.t('NEW_CONVERSATION.TITLE');

  if (IOS_DESIGN) {
    return (
      <View style={tailwind.style('px-4 pt-3 pb-1')}>
        <View style={tailwind.style('flex-row items-center justify-between')}>
          <GlassCircleButton
            icon={<CloseIcon stroke={tailwind.color('text-gray-950')} strokeWidth={1.5} />}
            onPress={onClose}
            disabled={isSending}
            iconSize={16}
            accessibilityLabel={i18n.t('NEW_CONVERSATION.CLOSE')}
          />
          <GlassCapsule>
            {canAttach ? <AttachAction onAttach={onAttach} size={SIZE} /> : null}
            <SendAction canSend={canSend} isSending={isSending} onSend={onSend} size={SIZE - 4} />
          </GlassCapsule>
        </View>
        <View style={tailwind.style('flex-row pt-3 pb-2')}>
          <LargeHeaderTitle title={title} />
        </View>
      </View>
    );
  }

  return (
    <View>
      <View style={tailwind.style('h-16 flex-row items-center px-1')}>
        <Pressable
          onPress={onClose}
          disabled={isSending}
          accessibilityRole="button"
          accessibilityLabel={i18n.t('NEW_CONVERSATION.CLOSE')}
          style={tailwind.style('h-12 w-12 items-center justify-center')}>
          <Icon icon={<CloseIcon stroke={tailwind.color('text-gray-950')} />} size={24} />
        </Pressable>
        <View style={tailwind.style('flex-1')} />
        {canAttach ? <AttachAction onAttach={onAttach} size={48} /> : null}
        <SendAction canSend={canSend} isSending={isSending} onSend={onSend} size={48} />
      </View>
      <Text
        numberOfLines={1}
        accessibilityRole="header"
        style={tailwind.style('px-4 pb-3 text-2xl leading-8 font-inter-420-20 text-gray-950')}>
        {title}
      </Text>
    </View>
  );
};
