import type { CustomAttribute } from '@/types';
import { transformContact } from '@/utils/camelCaseKeys';
import { getContactAttributesToDisplay } from '../contactAttributes';

const makeAttribute = (overrides: Partial<CustomAttribute>): CustomAttribute => ({
  id: 1,
  attributeDisplayName: 'Plan Tier',
  attributeDisplayType: 'list',
  attributeDescription: '',
  attributeKey: 'plan_tier',
  regexPattern: '',
  regexCue: '',
  attributeValues: ['Free', 'Pro', 'Enterprise'],
  attributeModel: 'contact_attribute',
  defaultValue: '',
  createdAt: '',
  updatedAt: '',
  value: '',
  ...overrides,
});

describe('getContactAttributesToDisplay', () => {
  it('includes set attributes and unset list attributes with defined options', () => {
    const attributes: CustomAttribute[] = [
      makeAttribute({
        id: 1,
        attributeKey: 'plan_tier',
        attributeDisplayName: 'Plan Tier',
        attributeDisplayType: 'list',
        attributeValues: ['Free', 'Pro'],
      }),
      makeAttribute({
        id: 2,
        attributeKey: 'account_note',
        attributeDisplayName: 'Account Note',
        attributeDisplayType: 'text',
        attributeValues: [],
      }),
      makeAttribute({
        id: 3,
        attributeKey: 'empty_list',
        attributeDisplayName: 'Empty List',
        attributeDisplayType: 'list',
        attributeValues: [],
      }),
    ];

    const result = getContactAttributesToDisplay(attributes, {
      accountNote: 'VIP customer',
    });

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({ attributeKey: 'plan_tier', value: '' });
    expect(result[1]).toMatchObject({ attributeKey: 'account_note', value: 'VIP customer' });
  });

  it('matches keys transformed via transformContact / toCustomAttributeKey', () => {
    const attributes: CustomAttribute[] = [
      makeAttribute({
        id: 1,
        attributeKey: 'plan_2b',
        attributeDisplayName: 'Plan 2B',
        attributeDisplayType: 'list',
        attributeValues: ['Gold', 'Silver'],
      }),
    ];

    const transformed = transformContact({
      id: 1,
      custom_attributes: { plan_2b: 'Gold' },
    });
    const result = getContactAttributesToDisplay(attributes, transformed.customAttributes);

    expect(result).toHaveLength(1);
    expect(result[0].value).toBe('Gold');
  });
});
