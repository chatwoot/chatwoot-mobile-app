import { useTailwind } from '@/theme/useTailwind';
import React from 'react';
import { Pressable } from 'react-native';
import Animated from 'react-native-reanimated';
import { Avatar } from '@/components-next';
type MentionUserProps = {
  name: string;
  thumbnail?: string | null;
  lastItem: boolean;
  onPress: () => void;
};
export const MentionUser = (props: MentionUserProps) => {
  const tailwind = useTailwind();
  const { lastItem, name, thumbnail, onPress } = props;
  return (
    <Pressable onPress={onPress} style={tailwind.style('flex flex-row items-center')}>
      <Avatar src={{ uri: thumbnail || undefined }} name={name} size="md" />
      <Animated.View
        style={tailwind.style(
          'flex-1 ml-3 flex-row justify-between py-[11px] pr-3',
          !lastItem ? 'border-b-[1px] border-blackA-A3' : '',
        )}>
        <Animated.Text
          style={[
            tailwind.style(
              'text-base text-gray-950 font-inter-420-20 leading-[21px] tracking-[0.16px]',
            ),
          ]}>
          {name}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
};
