import { useTailwind } from '@/theme/useTailwind';
import React, { useMemo } from 'react';
import { ScrollView } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import i18n from '@/i18n';
import { NormalizedTemplate } from '@/types';
import { filterTemplatesByQuery } from '@/utils/messageTemplateUtils';

import TemplateEmptyState from './TemplateEmptyState';
import TemplateSearchBar from './TemplateSearchBar';
import WhatsAppTemplateItem from './WhatsAppTemplateItem';

type TemplatePickerProps = {
  templates: NormalizedTemplate[];
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSelect: (template: NormalizedTemplate) => void;
};

const LIST_BOTTOM_PADDING = 24;

const TemplatePicker = ({
  templates,
  searchQuery,
  onSearchChange,
  onSelect,
}: TemplatePickerProps) => {
  const tailwind = useTailwind();
  const { bottom } = useSafeAreaInsets();

  const filteredTemplates = useMemo(
    () => filterTemplatesByQuery(templates, searchQuery),
    [templates, searchQuery],
  );

  const renderListBody = () => {
    if (templates.length === 0) {
      return <TemplateEmptyState label={i18n.t('CONTENT_TEMPLATE.NO_TEMPLATES')} />;
    }
    if (filteredTemplates.length === 0) {
      return <TemplateEmptyState label={i18n.t('CONTENT_TEMPLATE.NO_RESULTS')} />;
    }
    return (
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        // Clears the home indicator.
        contentContainerStyle={tailwind.style(`pb-[${LIST_BOTTOM_PADDING + bottom}px]`)}>
        {filteredTemplates.map((template, index) => (
          <WhatsAppTemplateItem
            key={`${template.platform}-${template.id}`}
            template={template}
            onPress={onSelect}
            isLastItem={index === filteredTemplates.length - 1}
          />
        ))}
      </ScrollView>
    );
  };

  return (
    <Animated.View style={tailwind.style('flex-1')}>
      {templates.length > 0 && (
        <TemplateSearchBar value={searchQuery} onChangeText={onSearchChange} />
      )}
      {renderListBody()}
    </Animated.View>
  );
};

export default TemplatePicker;
