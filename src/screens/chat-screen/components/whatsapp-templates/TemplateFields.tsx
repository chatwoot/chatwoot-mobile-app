import { useTailwind } from '@/theme/useTailwind';
import React, { useState } from 'react';
import { View } from 'react-native';

import i18n from '@/i18n';
import { NormalizedTemplate } from '@/types';
import {
  TemplateFormState,
  getHeaderVariables,
  hasMediaHeader,
  isDocumentHeader,
} from '@/utils/messageTemplateUtils';

import TemplateBodyPreview from './TemplateBodyPreview';
import TemplateMediaInputField from './TemplateMediaInputField';
import TemplateSectionLabel from './TemplateSectionLabel';
import TemplateVariableInput from './TemplateVariableInput';

const MEDIA_URL_FIELD = '__mediaUrl';
const MEDIA_NAME_FIELD = '__mediaName';
const buttonFieldKey = (index: number) => `__button_${index}`;
const headerFieldKey = (key: string) => `__header_${key}`;

type TemplateFieldsProps = {
  template: NormalizedTemplate;
  state: TemplateFormState;
  onChange: (update: (previous: TemplateFormState) => TemplateFormState) => void;
};

const TemplateFields = ({ template, state, onChange }: TemplateFieldsProps) => {
  const tailwind = useTailwind();
  const [focusedKey, setFocusedKey] = useState<string | null>(null);

  const showMediaInput =
    template.platform === 'twilio'
      ? Boolean(template.isMediaTemplate && template.mediaVariableKey)
      : hasMediaHeader(template);
  const showDocumentName = template.platform === 'whatsapp' && isDocumentHeader(template);
  const headerText = template.header?.format === 'TEXT' ? template.header.text : undefined;
  const headerVariables = getHeaderVariables(template);

  const handleBodyChange = (key: string) => (value: string) => {
    onChange(prev => ({ ...prev, bodyValues: { ...prev.bodyValues, [key]: value } }));
  };
  const handleHeaderChange = (key: string) => (value: string) => {
    onChange(prev => ({ ...prev, headerValues: { ...prev.headerValues, [key]: value } }));
  };
  const handleMediaUrlChange = (value: string) => onChange(prev => ({ ...prev, mediaUrl: value }));
  const handleMediaNameChange = (value: string) =>
    onChange(prev => ({ ...prev, mediaName: value }));
  const handleButtonChange = (index: number) => (value: string) => {
    onChange(prev => ({ ...prev, buttonValues: { ...prev.buttonValues, [index]: value } }));
  };

  const handleFocus = (key: string) => () => setFocusedKey(key);
  const handleBlur = (key: string) => () => setFocusedKey(prev => (prev === key ? null : prev));

  const mediaLabel =
    template.platform === 'twilio'
      ? i18n.t('CONTENT_TEMPLATE.MEDIA_URL')
      : template.header?.format === 'IMAGE'
        ? i18n.t('CONTENT_TEMPLATE.IMAGE_URL')
        : template.header?.format === 'VIDEO'
          ? i18n.t('CONTENT_TEMPLATE.VIDEO_URL')
          : i18n.t('CONTENT_TEMPLATE.DOCUMENT_URL');
  const withImagePreview = template.platform === 'whatsapp' && template.header?.format === 'IMAGE';
  const mediaPlaceholder =
    (template.platform === 'twilio' && template.templateMediaUrl) ||
    i18n.t('CONTENT_TEMPLATE.MEDIA_URL_PLACEHOLDER');

  return (
    <View>
      {headerText && (
        <View style={tailwind.style('mb-2')}>
          <TemplateBodyPreview body={headerText} values={state.headerValues} />
        </View>
      )}
      <TemplateBodyPreview body={template.body} values={state.bodyValues} />

      {showMediaInput && (
        <TemplateMediaInputField
          label={mediaLabel}
          value={state.mediaUrl}
          placeholder={mediaPlaceholder}
          onChangeText={handleMediaUrlChange}
          isFocused={focusedKey === MEDIA_URL_FIELD}
          onFocus={handleFocus(MEDIA_URL_FIELD)}
          onBlur={handleBlur(MEDIA_URL_FIELD)}
          withImagePreview={withImagePreview}
        />
      )}

      {showDocumentName && (
        <TemplateMediaInputField
          label={i18n.t('CONTENT_TEMPLATE.DOCUMENT_NAME')}
          value={state.mediaName}
          placeholder={i18n.t('CONTENT_TEMPLATE.DOCUMENT_NAME_PLACEHOLDER')}
          onChangeText={handleMediaNameChange}
          isFocused={focusedKey === MEDIA_NAME_FIELD}
          onFocus={handleFocus(MEDIA_NAME_FIELD)}
          onBlur={handleBlur(MEDIA_NAME_FIELD)}
          keyboardType="default"
        />
      )}

      {headerVariables.length > 0 && (
        <View style={tailwind.style('mt-6')}>
          <TemplateSectionLabel label={i18n.t('CONTENT_TEMPLATE.HEADER_VARIABLES')} />
          {headerVariables.map(key => (
            <TemplateVariableInput
              key={headerFieldKey(key)}
              label={key}
              value={state.headerValues[key] || ''}
              onChangeText={handleHeaderChange(key)}
              isFocused={focusedKey === headerFieldKey(key)}
              onFocus={handleFocus(headerFieldKey(key))}
              onBlur={handleBlur(headerFieldKey(key))}
            />
          ))}
        </View>
      )}

      {template.variables.length > 0 && (
        <View style={tailwind.style('mt-6')}>
          <TemplateSectionLabel label={i18n.t('CONTENT_TEMPLATE.VARIABLES')} />
          {template.variables.map(key => (
            <TemplateVariableInput
              key={key}
              label={key}
              value={state.bodyValues[key] || ''}
              onChangeText={handleBodyChange(key)}
              isFocused={focusedKey === key}
              onFocus={handleFocus(key)}
              onBlur={handleBlur(key)}
            />
          ))}
        </View>
      )}

      {template.buttons && template.buttons.length > 0 && (
        <View style={tailwind.style('mt-6')}>
          <TemplateSectionLabel label={i18n.t('CONTENT_TEMPLATE.BUTTON_PARAMETERS')} />
          {template.buttons.map(button => (
            <TemplateVariableInput
              key={buttonFieldKey(button.index)}
              label={`${button.index + 1}`}
              value={state.buttonValues[button.index] || ''}
              onChangeText={handleButtonChange(button.index)}
              isFocused={focusedKey === buttonFieldKey(button.index)}
              onFocus={handleFocus(buttonFieldKey(button.index))}
              onBlur={handleBlur(buttonFieldKey(button.index))}
            />
          ))}
        </View>
      )}
    </View>
  );
};

export default TemplateFields;
