import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AppState } from 'react-native';
import { MessagesListContainer } from '../MessagesListContainer';
import { ConversationService } from '@/store/conversation/conversationService';

let mockAccount = 1;
let mockFocused = true;
let mockNewer = true;
let mockAppStateListener: (state: string) => void;
const mockReconnect = new Set<() => void>();
const mockDisconnect = new Set<() => void>();
const mockActions: { type: string }[] = [];
function mockDispatch(action: unknown): unknown {
  if (typeof action === 'function') return action(mockDispatch, () => ({}), undefined);
  if (action && typeof action === 'object' && 'type' in action && typeof action.type === 'string') {
    mockActions.push({ type: action.type });
  }
  return action;
}

jest.mock('@/hooks', () => ({
  useAppDispatch: () => mockDispatch,
  useAppSelector: (selector: (state: object) => unknown) => selector({}),
}));
jest.mock('@/context', () => ({
  useChatWindowContext: () => ({ conversationId: 12, setAddMenuOptionSheetState: jest.fn() }),
  useRefsContext: () => ({ messageListRef: { current: null } }),
}));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => mockFocused }));
jest.mock('@/store/conversation/conversationSelectors', () => ({
  selectConversationById: () => ({ id: 12, messages: [] }),
  getMessagesByConversationId: () => [{ id: 10, createdAt: 10 }],
  selectIsAllMessagesFetched: () => true,
  selectIsAllNewerMessagesFetched: () => mockNewer,
  selectIsLoadingMessages: () => false,
}));
jest.mock('@/store/auth/authSelectors', () => ({
  selectCurrentUserAccountId: () => mockAccount,
  selectPubSubToken: () => 'token',
  selectUserId: () => 1,
}));
jest.mock('@/store/settings/settingsSelectors', () => ({
  selectWebSocketUrl: () => 'wss://example.test',
}));
jest.mock('@/store/conversation/sendMessageSlice', () => ({ selectAttachments: () => [] }));
jest.mock('@/store/inbox/inboxSelectors', () => ({ selectInboxById: () => null }));
jest.mock('@/store/conversation-participant/conversationParticipantActions', () => ({
  conversationParticipantActions: { index: () => ({ type: 'participants' }) },
}));
jest.mock('@/store/conversation/conversationService', () => ({
  ConversationService: { fetchPreviousMessages: jest.fn(), markMessageRead: jest.fn() },
}));
jest.mock('@/utils/actionCable', () => ({
  __esModule: true,
  default: {
    subscribeToReconnect: (fn: () => void) => {
      mockReconnect.add(fn);
      return () => mockReconnect.delete(fn);
    },
    subscribeToDisconnect: (fn: () => void) => {
      mockDisconnect.add(fn);
      return () => mockDisconnect.delete(fn);
    },
  },
}));
jest.mock('@/theme/useTailwind', () => ({ useTailwind: () => ({ style: () => ({}) }) }));
jest.mock('@/navigation/split/usePaneRightInset', () => ({ usePaneRightInset: () => 0 }));
jest.mock('@/utils', () => ({ getGroupedMessages: () => [], isAnEmailChannel: () => false }));
jest.mock('../MessagesList', () => ({ MessagesList: 'MessagesList' }));
jest.mock('../useScrollToMessage', () => ({ useScrollToMessage: () => ({ isListVisible: true }) }));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardGestureArea: 'KeyboardGestureArea',
}));
jest.mock('@/i18n', () => ({ t: (key: string) => key }));
jest.mock('@sentry/react-native', () => ({ captureException: jest.fn() }));

const fetchMessages = ConversationService.fetchPreviousMessages as jest.Mock;
const response = { conversationId: 12, messages: [{ id: 11, createdAt: 11 }], meta: {} };
const deferred = () => Promise.withResolvers<typeof response>();
const flush = async () => {
  await act(async () => {
    await Promise.resolve();
  });
};

beforeEach(() => {
  mockAccount = 1;
  mockFocused = true;
  mockNewer = true;
  mockActions.length = 0;
  mockReconnect.clear();
  mockDisconnect.clear();
  AppState.currentState = 'active';
  fetchMessages.mockReset().mockResolvedValue(response);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    mockAppStateListener = listener as (state: string) => void;
    return { remove: jest.fn() };
  });
});
afterEach(() => jest.restoreAllMocks());

describe('message recovery lifecycle', () => {
  it('recovers from the pre-background cursor on foreground without a network event', async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MessagesListContainer />);
    });
    fetchMessages.mockClear();
    await act(async () => {
      mockAppStateListener('background');
      mockReconnect.forEach(fn => fn());
    });
    expect(fetchMessages).not.toHaveBeenCalled();
    await act(async () => {
      mockAppStateListener('active');
    });
    expect(fetchMessages).toHaveBeenCalledTimes(1);
    expect(fetchMessages.mock.calls[0][0]).toEqual({ conversationId: 12, afterId: 10 });
    act(() => renderer.unmount());
  });

  it('aborts the old account response even when returning to that account', async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<MessagesListContainer />);
    });
    const old = deferred();
    fetchMessages.mockClear().mockReturnValueOnce(old.promise);
    await act(async () => {
      mockDisconnect.forEach(fn => fn());
      mockReconnect.forEach(fn => fn());
    });
    const signal = fetchMessages.mock.calls[0][1];
    await act(async () => {
      mockAccount = 2;
      renderer.update(<MessagesListContainer />);
    });
    await act(async () => {
      mockAccount = 1;
      renderer.update(<MessagesListContainer />);
    });
    expect(signal.aborted).toBe(true);
    old.resolve(response);
    await flush();
    expect(
      mockActions.filter(action => action.type === 'conversations/recoverMessages/fulfilled'),
    ).toHaveLength(0);
    act(() => renderer.unmount());
  });

  it('shares one in-flight recovery across two visible copies', async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(
        <>
          <MessagesListContainer />
          <MessagesListContainer />
        </>,
      );
    });
    const pending = deferred();
    fetchMessages.mockClear().mockReturnValueOnce(pending.promise);
    await act(async () => {
      mockDisconnect.forEach(fn => fn());
      mockReconnect.forEach(fn => fn());
    });
    expect(fetchMessages).toHaveBeenCalledTimes(1);
    pending.resolve(response);
    await flush();
    act(() => renderer.unmount());
  });
});
