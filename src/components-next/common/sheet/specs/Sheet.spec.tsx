import React, { createRef } from 'react';
import { Platform, StyleSheet, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { TrueSheet } from '@lodev09/react-native-true-sheet';

import { Sheet, type SheetRef } from '../Sheet';

const mockPresent = jest.fn(() => Promise.resolve());
const mockDismiss = jest.fn(() => Promise.resolve());
const mockResize = jest.fn(() => Promise.resolve());

jest.mock('@lodev09/react-native-true-sheet', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');

  const TrueSheet = ReactActual.forwardRef((props: Record<string, unknown>, ref) => {
    ReactActual.useImperativeHandle(ref, () => ({
      present: mockPresent,
      dismiss: mockDismiss,
      resize: mockResize,
    }));
    return ReactActual.createElement(
      View,
      { testID: 'MockTrueSheet' },
      props.children as React.ReactNode,
    );
  });
  TrueSheet.displayName = 'TrueSheet';

  return { TrueSheet };
});

jest.mock('@/theme/useTailwind', () => {
  const { tailwind } = jest.requireActual('@/theme/tailwind');
  return {
    useTailwind: () => tailwind,
  };
});

describe('Sheet', () => {
  const originalOS = Platform.OS;

  afterEach(() => {
    jest.replaceProperty(Platform, 'OS', originalOS);
    jest.clearAllMocks();
  });

  it('wraps TrueSheet in a non-collapsable pointerEvents="none" View on Android', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const ref = createRef<SheetRef>();

    let tree: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <Sheet ref={ref} autoSize>
          <Text>Content</Text>
        </Sheet>,
      );
    });

    const json = tree!.toJSON() as TestRenderer.ReactTestRendererJSON;
    expect(json.type).toBe('View');
    expect(json.props.pointerEvents).toBe('none');
    expect(json.props.collapsable).toBe(false);
    expect(StyleSheet.flatten(json.props.style)).toMatchObject({
      ...StyleSheet.absoluteFill,
      zIndex: -9999,
    });

    const trueSheets = tree!.root.findAllByType(TrueSheet);
    expect(trueSheets).toHaveLength(1);
    expect(json.children).toHaveLength(1);
    expect((json.children![0] as TestRenderer.ReactTestRendererJSON).props.testID).toBe(
      'MockTrueSheet',
    );
    expect(tree!.root.findByType(Text).props.children).toBe('Content');

    act(() => {
      ref.current?.present(0);
      ref.current?.resize(1);
      ref.current?.dismiss();
    });
    expect(mockPresent).toHaveBeenCalledWith(0);
    expect(mockResize).toHaveBeenCalledWith(1);
    expect(mockDismiss).toHaveBeenCalledTimes(1);
  });

  it('renders TrueSheet directly without a pointerEvents="none" wrapper on iOS', () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const ref = createRef<SheetRef>();

    let tree: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <Sheet ref={ref} autoSize>
          <Text>Content</Text>
        </Sheet>,
      );
    });

    const json = tree!.toJSON() as TestRenderer.ReactTestRendererJSON;
    expect(json.props.testID).toBe('MockTrueSheet');
    expect(json.props.pointerEvents).toBeUndefined();
    expect(tree!.root.findAllByProps({ pointerEvents: 'none' })).toHaveLength(0);

    act(() => {
      ref.current?.present();
      ref.current?.dismiss();
    });
    expect(mockPresent).toHaveBeenCalledWith(undefined);
    expect(mockDismiss).toHaveBeenCalledTimes(1);
  });
});
