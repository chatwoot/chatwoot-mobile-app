import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ChatRefsProvider, RefsProvider, useRefsContext } from '../RefsContext';

jest.mock('react-native-pager-view', () => 'PagerView');

type Refs = ReturnType<typeof useRefsContext>;

describe('ChatRefsProvider', () => {
  it('gives each chat its own chat refs and shares the app refs', () => {
    const captured: Refs[] = [];
    const Capture = () => {
      captured.push(useRefsContext());
      return null;
    };

    act(() => {
      TestRenderer.create(
        <RefsProvider>
          <ChatRefsProvider>
            <Capture />
          </ChatRefsProvider>
          <ChatRefsProvider>
            <Capture />
          </ChatRefsProvider>
        </RefsProvider>,
      );
    });

    const [first, second] = captured;
    expect(first.chatPagerView).not.toBe(second.chatPagerView);
    expect(first.macrosListSheetRef).not.toBe(second.macrosListSheetRef);
    expect(first.actionsModalSheetRef).not.toBe(second.actionsModalSheetRef);
    expect(first.switchAccountSheetRef).toBe(second.switchAccountSheetRef);
  });
});
