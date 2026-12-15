import React from 'react';
import { Platform } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import type { CustomAttribute } from '@/types';
import { ContactMetaInformation } from '../ContactMetaInformation';
import { contactActions } from '@/store/contact/contactActions';
import { showToast } from '@/utils/toastUtils';

const mockDispatch = jest.fn();

jest.mock('react-native-reanimated', () => {
  const { View, Text } = jest.requireActual('react-native');
  return { __esModule: true, default: { View, Text } };
});

jest.mock('@/hooks', () => ({
  useAppDispatch: () => mockDispatch,
}));

jest.mock('@/theme/useTailwind', () => ({
  useTailwind: () => ({
    style: (...args: unknown[]) => ({ classNames: args.filter(Boolean) }),
    color: () => '#000000',
    isDark: false,
  }),
}));

jest.mock('@react-native-clipboard/clipboard', () => ({
  setString: jest.fn(),
}));

jest.mock('@sentry/react-native', () => ({
  captureException: jest.fn(),
}));

jest.mock('@/components-next/common/sheet/Sheet', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ReactLib = require('react');
  return {
    Sheet: ReactLib.forwardRef(
      (
        props: { children: React.ReactNode },
        ref: React.Ref<{ present: () => void; dismiss: () => void }>,
      ) => {
        ReactLib.useImperativeHandle(ref, () => ({
          present: jest.fn(),
          dismiss: jest.fn(),
        }));
        return ReactLib.createElement('Sheet', props, props.children);
      },
    ),
  };
});

jest.mock('@/navigation/split/SplitViewContext', () => ({
  useIsInDetailPane: () => false,
}));

jest.mock('@/utils', () => ({
  IOS_DESIGN: false,
}));

jest.mock('@/i18n', () => ({
  t: (key: string) => key,
}));

jest.mock('@/utils/toastUtils', () => ({
  showToast: jest.fn(),
}));

jest.mock('@/store/contact/contactActions', () => ({
  contactActions: {
    updateCustomAttributes: jest.fn(payload => ({
      type: 'contact/updateCustomAttributes',
      payload,
    })),
  },
}));

jest.mock('zeego/dropdown-menu', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ReactLib = require('react');
  const makeComp = (name: string) => (props: Record<string, unknown>) =>
    ReactLib.createElement(name, props, props.children as React.ReactNode);
  return {
    Root: makeComp('DropdownRoot'),
    Trigger: makeComp('DropdownTrigger'),
    Content: makeComp('DropdownContent'),
    Group: makeComp('DropdownGroup'),
    CheckboxItem: makeComp('DropdownCheckboxItem'),
    Item: makeComp('DropdownItem'),
    ItemIndicator: makeComp('DropdownItemIndicator'),
    ItemTitle: makeComp('DropdownItemTitle'),
  };
});

const listAttribute: CustomAttribute = {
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
  value: 'Free',
};

describe('ContactMetaInformation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDispatch.mockReturnValue({
      unwrap: jest.fn().mockResolvedValue({}),
    });
  });

  it('dispatches updateCustomAttributes when a new list option is selected', async () => {
    const originalOS = Platform.OS;
    Platform.OS = 'ios';

    try {
      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(
          <ContactMetaInformation attributes={[listAttribute]} contactId={42} />,
        );
      });

      const items = renderer.root.findAllByType('DropdownCheckboxItem' as never);

      // Selecting the already-active option ('Free') should be a no-op
      await act(async () => {
        items[0].props.onValueChange();
      });
      expect(mockDispatch).not.toHaveBeenCalled();

      // Selecting 'Enterprise' dispatches the update and shows a confirmation toast
      await act(async () => {
        items[2].props.onValueChange();
      });
      expect(contactActions.updateCustomAttributes).toHaveBeenCalledWith({
        contactId: 42,
        customAttributes: { plan_tier: 'Enterprise' },
      });
      expect(showToast).toHaveBeenCalledWith({ message: 'CONTACT_DETAILS.ATTRIBUTE_UPDATED' });
    } finally {
      Platform.OS = originalOS;
    }
  });

  it('disables every editable row while an attribute update is pending', async () => {
    const originalOS = Platform.OS;
    Platform.OS = 'ios';
    let resolveUpdate!: (value: unknown) => void;
    mockDispatch.mockReturnValue({
      unwrap: jest.fn(
        () =>
          new Promise(resolve => {
            resolveUpdate = resolve;
          }),
      ),
    });

    try {
      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(
          <ContactMetaInformation
            attributes={[
              listAttribute,
              {
                ...listAttribute,
                id: 2,
                attributeKey: 'region',
                attributeDisplayName: 'Region',
                attributeValues: ['North', 'South'],
                value: 'North',
              },
            ]}
            contactId={42}
          />,
        );
      });

      const triggersBefore = renderer.root.findAllByType('DropdownTrigger' as never);
      expect(triggersBefore).toHaveLength(2);
      expect(triggersBefore.every(trigger => !trigger.props.disabled)).toBe(true);

      await act(async () => {
        renderer.root.findAllByType('DropdownCheckboxItem' as never)[2].props.onValueChange();
      });

      const triggersDuring = renderer.root.findAllByType('DropdownTrigger' as never);
      expect(triggersDuring.every(trigger => trigger.props.disabled)).toBe(true);

      await act(async () => {
        resolveUpdate({});
      });
    } finally {
      Platform.OS = originalOS;
    }
  });

  it('shows error toast when updating list attribute fails', async () => {
    const originalOS = Platform.OS;
    Platform.OS = 'ios';
    mockDispatch.mockReturnValue({
      unwrap: jest.fn().mockRejectedValue(new Error('Network error')),
    });

    try {
      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(
          <ContactMetaInformation attributes={[listAttribute]} contactId={42} />,
        );
      });

      const items = renderer.root.findAllByType('DropdownCheckboxItem' as never);
      await act(async () => {
        items[1].props.onValueChange();
      });

      expect(showToast).toHaveBeenCalledWith({
        message: 'CONTACT_DETAILS.ATTRIBUTE_UPDATE_ERROR',
      });
    } finally {
      Platform.OS = originalOS;
    }
  });
});
