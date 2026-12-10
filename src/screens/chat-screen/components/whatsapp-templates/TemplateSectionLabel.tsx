import { useTailwind } from '@/theme/useTailwind';
import React from 'react';
import Animated from 'react-native-reanimated';

type TemplateSectionLabelProps = {
  label: string;
};

const TemplateSectionLabel = ({ label }: TemplateSectionLabelProps) => {
  const tailwind = useTailwind();
  return (
    <Animated.Text
      style={tailwind.style(
        'mb-3 text-[15px] font-inter-medium-24 tracking-[0.225px] text-gray-500',
      )}>
      {label}
    </Animated.Text>
  );
};

export default TemplateSectionLabel;
