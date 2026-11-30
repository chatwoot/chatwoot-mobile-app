import { camelCase } from 'lodash';
import type { CustomAttribute } from '@/types';
import { toCustomAttributeKey } from '@/utils/camelCaseKeys';

export type ContactAttributeItem = CustomAttribute & { value: string };

/**
 * Returns the contact custom attributes to display on ContactDetailsScreen.
 * Includes any attribute whose value is set on the contact, plus list-type
 * attributes with defined options so agents can assign or update them directly.
 */
export const getContactAttributesToDisplay = (
  attributes: CustomAttribute[],
  customAttributes?: Record<string, unknown> | null,
): ContactAttributeItem[] => {
  if (!attributes.length) {
    return [];
  }

  const normalizedValues = customAttributes || {};

  return attributes.reduce<ContactAttributeItem[]>((result, attribute) => {
    const transformedKey = toCustomAttributeKey(attribute.attributeKey);
    const fallbackKey = camelCase(attribute.attributeKey);
    const matchedKey =
      transformedKey in normalizedValues
        ? transformedKey
        : fallbackKey in normalizedValues
          ? fallbackKey
          : null;

    const isSelectableList =
      attribute.attributeDisplayType === 'list' && (attribute.attributeValues?.length ?? 0) > 0;

    if (matchedKey !== null || isSelectableList) {
      const rawValue = matchedKey !== null ? normalizedValues[matchedKey] : '';
      result.push({
        ...attribute,
        value: rawValue == null ? '' : String(rawValue),
      });
    }

    return result;
  }, []);
};
