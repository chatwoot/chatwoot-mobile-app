import { useTailwind } from '@/theme/useTailwind';
import React from 'react';
import { Text } from 'react-native';

export const SectionHeader = ({ title }: { title: string }) => {
  const tailwind = useTailwind();
  return (
    <Text
      accessibilityRole="header"
      style={tailwind.style(
        'px-4 pt-3 pb-1 text-[12px] leading-[16px] font-inter-medium-24 uppercase text-gray-700',
      )}>
      {title}
    </Text>
  );
};
