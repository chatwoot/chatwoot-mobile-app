import React, { useRef, useState } from 'react';
import Animated from 'react-native-reanimated';

import { CustomAttribute, AttributeListType } from '@/types';
import { AttributeList } from '@/components-next/list-components/AttributeList';
import { useAppDispatch } from '@/hooks';
import { contactActions } from '@/store/contact/contactActions';
import { showToast } from '@/utils/toastUtils';
import i18n from '@/i18n';

export const ContactMetaInformation = ({
  attributes,
  contactId,
}: {
  attributes: CustomAttribute[];
  contactId?: number;
}) => {
  const dispatch = useAppDispatch();
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const isUpdatingRef = useRef(false);

  const handleSelectListOption = async (attribute: CustomAttribute, nextValue: string | null) => {
    if (!contactId || isUpdatingRef.current || updatingKey !== null) {
      return;
    }

    const normalizedNext = nextValue ?? '';
    const currentValue = attribute.value ?? '';
    if (normalizedNext === currentValue) {
      return;
    }

    isUpdatingRef.current = true;
    setUpdatingKey(attribute.attributeKey);
    try {
      await dispatch(
        contactActions.updateCustomAttributes({
          contactId,
          customAttributes: {
            [attribute.attributeKey]: nextValue,
          },
        }),
      ).unwrap();
      showToast({ message: i18n.t('CONTACT_DETAILS.ATTRIBUTE_UPDATED') });
    } catch {
      showToast({ message: i18n.t('CONTACT_DETAILS.ATTRIBUTE_UPDATE_ERROR') });
    } finally {
      isUpdatingRef.current = false;
      setUpdatingKey(null);
    }
  };

  const processedAttributes: AttributeListType[] = attributes.map(attribute => {
    const isEditableList =
      attribute.attributeDisplayType === 'list' &&
      Boolean(contactId) &&
      (attribute.attributeValues?.length ?? 0) > 0;

    return {
      key: attribute.attributeKey,
      title: attribute.attributeDisplayName,
      subtitle: attribute.value,
      subtitleType: 'dark',
      type: attribute.attributeDisplayType as AttributeListType['type'],
      ...(isEditableList
        ? {
            options: attribute.attributeValues || [],
            onSelect: (value: string | null) => handleSelectListOption(attribute, value),
            isUpdating: updatingKey === attribute.attributeKey,
          }
        : {}),
    };
  });

  return (
    <Animated.View>
      <AttributeList
        sectionTitle={i18n.t('CONTACT_DETAILS.CONTACT_ATTRIBUTES')}
        list={processedAttributes}
      />
    </Animated.View>
  );
};
