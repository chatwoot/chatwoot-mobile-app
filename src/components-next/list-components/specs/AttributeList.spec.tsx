import React from 'react';
import { Platform } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import Clipboard from '@react-native-clipboard/clipboard';
import { AttributeList } from '../AttributeList';

jest.mock('react-native-reanimated', () => {
  const { View, Text } = jest.requireActual('react-native');
  return { __esModule: true, default: { View, Text } };
});

jest.mock('@/theme/useTailwind', () => ({
  useTailwind: () => ({
    style: (...args: unknown[]) => ({ classNames: args.filter(Boolean) }),
    color: () => '#000000',
    isDark: false,
  }),
}));

jest.mock('@/navigation/split/SplitViewContext', () => ({
  useIsInDetailPane: () => false,
}));

jest.mock('@/utils', () => ({
  IOS_DESIGN: false,
}));

jest.mock('@/i18n', () => ({
  t: (key: string) => key,
}));

jest.mock('@react-native-clipboard/clipboard', () => ({
  setString: jest.fn(),
}));

jest.mock('@/utils/toastUtils', () => ({
  showToast: jest.fn(),
}));

jest.mock('@sentry/react-native', () => ({
  captureException: jest.fn(),
}));

const mockPresent = jest.fn();
const mockDismiss = jest.fn();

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
          present: mockPresent,
          dismiss: mockDismiss,
        }));
        return ReactLib.createElement('Sheet', props, props.children);
      },
    ),
  };
});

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

describe('AttributeList', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders editable list attributes via DropdownMenu on iOS and invokes onSelect', () => {
    const originalOS = Platform.OS;
    Platform.OS = 'ios';
    const onSelect = jest.fn();

    try {
      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(
          <AttributeList
            sectionTitle="Contact Attributes"
            list={[
              {
                key: 'plan_tier',
                title: 'Plan Tier',
                subtitle: '',
                type: 'list',
                options: ['Free', 'Pro', 'Enterprise'],
                onSelect,
              },
            ]}
          />,
        );
      });

      const str = JSON.stringify(renderer.toJSON());
      expect(str).toContain('CONTACT_DETAILS.SELECT_OPTION');

      const items = renderer.root.findAllByType('DropdownCheckboxItem' as never);
      expect(items).toHaveLength(3);

      act(() => {
        items[1].props.onValueChange();
      });

      expect(onSelect).toHaveBeenCalledWith('Pro');
    } finally {
      Platform.OS = originalOS;
    }
  });

  it('renders editable list attributes via Sheet on Android and supports selecting and clearing', () => {
    const originalOS = Platform.OS;
    Platform.OS = 'android';
    const onSelect = jest.fn();

    try {
      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(
          <AttributeList
            sectionTitle="Contact Attributes"
            list={[
              {
                key: 'plan_tier',
                title: 'Plan Tier',
                subtitle: 'Free',
                type: 'list',
                options: ['Free', 'Pro'],
                onSelect,
              },
            ]}
          />,
        );
      });

      const trigger = renderer.root.findByProps({ accessibilityLabel: 'Plan Tier' });
      act(() => {
        trigger.props.onPress();
      });
      expect(mockPresent).toHaveBeenCalled();

      const radios = renderer.root.findAll(
        node =>
          node.props.accessibilityRole === 'radio' && typeof node.props.onPress === 'function',
      );
      expect(radios).toHaveLength(2);

      act(() => {
        radios[1].props.onPress();
      });
      expect(onSelect).toHaveBeenCalledWith('Pro');
      expect(mockDismiss).toHaveBeenCalled();

      const clearButton = renderer.root.find(
        node =>
          node.props.accessibilityLabel === 'CONTACT_DETAILS.CLEAR_OPTION' &&
          typeof node.props.onPress === 'function',
      );
      act(() => {
        clearButton.props.onPress();
      });
      expect(onSelect).toHaveBeenCalledWith(null);
    } finally {
      Platform.OS = originalOS;
    }
  });

  it('preserves copy-to-clipboard behavior for non-list attributes', () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(
        <AttributeList
          list={[
            {
              key: 'company',
              title: 'Company',
              subtitle: 'Chatwoot',
              type: 'text',
            },
          ]}
        />,
      );
    });

    const pressable = renderer.root.findAll(node => typeof node.props.onPress === 'function')[0];
    act(() => {
      pressable.props.onPress();
    });

    expect(Clipboard.setString).toHaveBeenCalledWith('Chatwoot');
  });
});
