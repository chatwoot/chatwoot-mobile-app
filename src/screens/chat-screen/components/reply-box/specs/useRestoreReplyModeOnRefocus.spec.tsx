import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { useAppDispatch } from '@/hooks';
import { togglePrivateMessage } from '@/store/conversation/sendMessageSlice';
import { useRestoreReplyModeOnRefocus } from '../useRestoreReplyModeOnRefocus';

jest.mock('@/hooks', () => ({ useAppDispatch: jest.fn() }));

const Probe = ({ isPrivate, isFocused }: { isPrivate: boolean; isFocused: boolean }) => {
  useRestoreReplyModeOnRefocus(isPrivate, isFocused);
  return null;
};

describe('useRestoreReplyModeOnRefocus', () => {
  const dispatch = jest.fn();

  beforeEach(() => {
    dispatch.mockClear();
    (useAppDispatch as jest.Mock).mockReturnValue(dispatch);
  });

  it('restores its own mode after a stacked chat changed it', () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<Probe isPrivate isFocused />);
    });
    act(() => renderer.update(<Probe isPrivate isFocused={false} />));
    act(() => renderer.update(<Probe isPrivate={false} isFocused={false} />));
    act(() => renderer.update(<Probe isPrivate={false} isFocused />));

    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith(togglePrivateMessage(true));
  });

  it('keeps a mode chosen while focused', () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<Probe isPrivate={false} isFocused />);
    });
    act(() => renderer.update(<Probe isPrivate isFocused />));
    act(() => renderer.update(<Probe isPrivate isFocused={false} />));
    act(() => renderer.update(<Probe isPrivate={false} isFocused={false} />));
    act(() => renderer.update(<Probe isPrivate={false} isFocused />));

    expect(dispatch).toHaveBeenCalledWith(togglePrivateMessage(true));
  });

  it('does nothing on first focus', () => {
    act(() => {
      TestRenderer.create(<Probe isPrivate isFocused />);
    });
    expect(dispatch).not.toHaveBeenCalled();
  });
});
