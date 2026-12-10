import { useTailwind } from '@/theme/useTailwind';
import React, { useMemo, useState } from 'react';
import Animated, { FadeIn } from 'react-native-reanimated';
import { ScrollView } from 'react-native';

import { NormalizedTemplate, TemplateSendParams } from '@/types';
import {
  TemplateFormState,
  buildTemplateSendPayload,
  createEmptyFormState,
  isTemplateComplete,
} from '@/utils/messageTemplateUtils';

import TemplateFields from './TemplateFields';
import TemplateFormHeader from './TemplateFormHeader';

type WhatsAppTemplateFormProps = {
  template: NormalizedTemplate;
  onBack: () => void;
  onSend: (payload: { message: string; templateParams: TemplateSendParams }) => void;
};

const WhatsAppTemplateForm = ({ template, onBack, onSend }: WhatsAppTemplateFormProps) => {
  const tailwind = useTailwind();
  const [state, setState] = useState<TemplateFormState>(createEmptyFormState);

  const canSend = useMemo(() => isTemplateComplete(template, state), [template, state]);

  const handleSend = () => {
    onSend(buildTemplateSendPayload(template, state));
  };

  return (
    <Animated.View entering={FadeIn.duration(250).springify()} style={tailwind.style('flex-1')}>
      <TemplateFormHeader
        title={template.name}
        canSend={canSend}
        onBack={onBack}
        onSend={handleSend}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={tailwind.style('px-6 pb-12 pt-2')}>
        <TemplateFields template={template} state={state} onChange={setState} />
      </ScrollView>
    </Animated.View>
  );
};

export default WhatsAppTemplateForm;
