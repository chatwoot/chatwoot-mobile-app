import { useTailwind } from '@/theme/useTailwind';
import React, { type PropsWithChildren, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import i18n from '@/i18n';
import { LABEL, ROW } from '@/screens/chat-screen/components/reply-box/emailHeadStyles';
import { IOS_DESIGN } from '@/utils';

export const fieldLabel = (key: string) => (IOS_DESIGN ? `${i18n.t(key)}:` : i18n.t(key));

type FieldRowProps = PropsWithChildren<{
  label: string;
  required?: boolean;
  focused?: boolean;
  trailing?: ReactNode;
}>;

export const FieldRow = ({ label, required, focused, trailing, children }: FieldRowProps) => {
  const tailwind = useTailwind();
  return (
    <View
      style={tailwind.style(
        ROW,
        'pl-4 gap-1.5',
        focused ? 'border-b-[1.5px] border-b-blue-800' : '',
      )}>
      <Text style={tailwind.style(LABEL)}>
        {label}
        {required ? <Text style={tailwind.style('text-ruby-800')}> *</Text> : null}
      </Text>
      {children}
      {trailing}
    </View>
  );
};
