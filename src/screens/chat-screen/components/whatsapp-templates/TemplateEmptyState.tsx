import { useTailwind } from '@/theme/useTailwind';
import React from 'react';
import Animated from 'react-native-reanimated';

type TemplateEmptyStateProps = {
  label: string;
};

const TemplateEmptyState = ({ label }: TemplateEmptyStateProps) => {
  const tailwind = useTailwind();
  return (
    <Animated.View style={tailwind.style('flex-1 items-center justify-center px-6 pt-6')}>
      <Animated.Text
        style={tailwind.style(
          'text-md font-inter-420-20 tracking-[0.16px] text-gray-700 text-center',
        )}>
        {label}
      </Animated.Text>
    </Animated.View>
  );
};

export default TemplateEmptyState;
