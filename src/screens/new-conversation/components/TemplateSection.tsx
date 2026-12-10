import { useTailwind } from '@/theme/useTailwind';
import React, { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Icon } from '@/components-next';
import { Sheet, type SheetRef } from '@/components-next/common/sheet/Sheet';
import i18n from '@/i18n';
import {
  TemplateFields,
  TemplatePicker,
} from '@/screens/chat-screen/components/whatsapp-templates';
import { InfoCircleIcon, WhatsAppMonochromeIcon } from '@/svg-icons';
import type { NormalizedTemplate, TemplateFormState } from '@/types';

type TemplateSectionProps = {
  templates: NormalizedTemplate[];
  template: NormalizedTemplate | null;
  state: TemplateFormState;
  onSelect: (template: NormalizedTemplate) => void;
  onChange: (update: (previous: TemplateFormState) => TemplateFormState) => void;
  onOpenPicker?: () => void;
};

export const TemplateSection = ({
  templates,
  template,
  state,
  onSelect,
  onChange,
  onOpenPicker,
}: TemplateSectionProps) => {
  const tailwind = useTailwind();
  const sheetRef = useRef<SheetRef>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const handleSelect = (selected: NormalizedTemplate) => {
    onSelect(selected);
    sheetRef.current?.dismiss();
  };

  const openPicker = onOpenPicker ?? (() => sheetRef.current?.present());

  return (
    <View style={tailwind.style('px-3 pt-3 gap-3')}>
      <View style={tailwind.style('flex-row gap-2 rounded-xl bg-gray-100 px-3 py-2.5')}>
        <Icon icon={<InfoCircleIcon stroke={tailwind.color('text-gray-700')} />} size={16} />
        <Text
          style={tailwind.style(
            'flex-1 text-[13px] leading-[18px] font-inter-420-20 text-gray-800',
          )}>
          {i18n.t('NEW_CONVERSATION.TEMPLATE_NOTICE')}
        </Text>
      </View>
      {template ? (
        <View
          style={tailwind.style('rounded-xl border-[0.5px] border-blackA-A6 px-3 pt-3 pb-4 mb-3')}>
          <View style={tailwind.style('flex-row items-center gap-2 mb-3')}>
            <Text
              numberOfLines={1}
              style={tailwind.style('flex-1 text-base font-inter-medium-24 text-gray-950')}>
              {`${template.name} · ${template.language}`}
            </Text>
            <Pressable onPress={openPicker} hitSlop={8} accessibilityRole="button">
              <Text style={tailwind.style('text-[15px] font-inter-medium-24 text-blue-800')}>
                {i18n.t('NEW_CONVERSATION.CHANGE')}
              </Text>
            </Pressable>
          </View>
          <TemplateFields template={template} state={state} onChange={onChange} />
        </View>
      ) : (
        <Pressable
          onPress={openPicker}
          accessibilityRole="button"
          style={({ pressed }) =>
            tailwind.style(
              'flex-row items-center gap-3 rounded-xl border-[0.5px] border-blackA-A6 px-3 py-3',
              pressed ? 'bg-gray-100' : '',
            )
          }>
          <Icon icon={<WhatsAppMonochromeIcon />} size={20} />
          <Text style={tailwind.style('flex-1 text-base font-inter-medium-24 text-blue-800')}>
            {i18n.t('NEW_CONVERSATION.CHOOSE_TEMPLATE')}
          </Text>
        </Pressable>
      )}
      {onOpenPicker ? null : (
        <Sheet ref={sheetRef} detents={[0.85]} scrollable onDismiss={() => setSearchQuery('')}>
          <Animated.View style={tailwind.style('flex-1 pt-4')}>
            <TemplatePicker
              templates={templates}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelect={handleSelect}
            />
          </Animated.View>
        </Sheet>
      )}
    </View>
  );
};
