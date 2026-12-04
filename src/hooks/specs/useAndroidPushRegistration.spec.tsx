import {
  useAndroidPushRegistration,
  stopAndroidPushRegistration,
} from '../useAndroidPushRegistration';
import { Platform } from 'react-native';
import { clearConversationCardSession } from '@/services/voice/chatwootCalls';

let mockCleanup: (() => void) | undefined;
let mockRefresh: (token: string) => void;
let mockStateChange: (state: string) => void;
let mockRead: Promise<string>;
let mockState = {
  auth: { headers: { uid: 'a' }, user: { id: 1 } },
  settings: { installationUrl: 'https://test/' },
};
const mockSave = jest.fn();
const mockDispatch = jest.fn((action: unknown) =>
  typeof action === 'function' ? action() : action,
);
const mockUnsubscribe = jest.fn();
const mockRemove = jest.fn();

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useEffect: (effect: () => () => void) => {
    mockCleanup = effect();
  },
}));
jest.mock('react-native', () => ({
  TurboModuleRegistry: { get: () => null },
  Platform: { OS: 'android' },
  AppState: {
    currentState: 'active',
    addEventListener: (_: string, callback: typeof mockStateChange) => {
      mockStateChange = callback;
      return { remove: mockRemove };
    },
  },
}));
jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: () => ({}),
  getToken: () => mockRead,
  onTokenRefresh: (_: unknown, callback: typeof mockRefresh) => {
    mockRefresh = callback;
    return mockUnsubscribe;
  },
}));
jest.mock('@sentry/react-native', () => ({ captureMessage: jest.fn() }));
jest.mock('@/services/voice/chatwootCalls', () => ({ clearConversationCardSession: jest.fn() }));
jest.mock('@/hooks', () => ({
  useAppDispatch: () => mockDispatch,
  useAppSelector: (selector: (state: typeof mockState) => unknown) => selector(mockState),
}));
jest.mock('@/store/storeAccessor', () => ({
  getStore: () => ({
    getState: () => mockState,
    subscribe: () => mockUnsubscribe,
  }),
}));
jest.mock('@/store/settings/settingsActions', () => ({
  registerAndroidToken: (token: string, current: () => boolean) => () => mockSave(token, current),
}));
jest.mock('@/store/settings/settingsSlice', () => ({
  setPushToken: (token: string) => ({ type: 'confirmed', token }),
}));

const flush = async () => {
  for (let i = 0; i < 12; i += 1) await Promise.resolve();
};

describe('Android push registration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(Platform, { OS: 'android' });
    mockCleanup = undefined;
    mockState = {
      auth: { headers: { uid: 'a' }, user: { id: 1 } },
      settings: { installationUrl: 'https://test/' },
    };
    mockSave.mockResolvedValue(true);
  });
  afterEach(() => mockCleanup?.());

  it('discards a stale initial read after token rotation', async () => {
    let resolveRead!: (token: string) => void;
    mockRead = new Promise(resolve => {
      resolveRead = resolve;
    });
    useAndroidPushRegistration();
    mockRefresh('new');
    resolveRead('old');
    await flush();
    expect(mockSave.mock.calls.map(call => call[0])).toEqual(['new']);
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'confirmed', token: 'new' });
  });

  it('waits for the active post before returning the token for logout', async () => {
    let finish!: (sent: boolean) => void;
    mockRead = Promise.resolve('first');
    mockSave.mockReturnValue(
      new Promise(resolve => {
        finish = resolve;
      }),
    );
    useAndroidPushRegistration();
    await flush();
    const stopped = stopAndroidPushRegistration();
    mockRefresh('second');
    finish(true);
    expect(await stopped).toBe('first');
    expect(mockSave.mock.calls.map(call => call[0])).toEqual(['first']);
  });

  it('retries a transient failure when the app returns to foreground', async () => {
    mockRead = Promise.resolve('first');
    mockSave.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(true);
    useAndroidPushRegistration();
    await flush();
    mockStateChange('background');
    mockStateChange('active');
    await flush();
    expect(mockSave.mock.calls.map(call => call[0])).toEqual(['first', 'first']);
  });

  it('serializes posts and sends only the latest rotation', async () => {
    let finish!: (sent: boolean) => void;
    mockRead = Promise.resolve('first');
    mockSave
      .mockReturnValueOnce(
        new Promise(resolve => {
          finish = resolve;
        }),
      )
      .mockResolvedValue(true);
    useAndroidPushRegistration();
    await flush();
    mockRefresh('second');
    mockRefresh('third');
    finish(true);
    await flush();
    expect(mockSave.mock.calls.map(call => call[0])).toEqual(['first', 'third']);
    mockRefresh('third');
    await flush();
    expect(mockSave).toHaveBeenCalledTimes(2);
  });

  it('does not retry a permanent HTTP failure on foreground', async () => {
    mockRead = Promise.resolve('first');
    mockSave.mockRejectedValueOnce({ response: { status: 403 } });
    useAndroidPushRegistration();
    await flush();
    mockStateChange('background');
    mockStateChange('active');
    await flush();
    expect(mockSave).toHaveBeenCalledTimes(1);
    mockRefresh('new');
    await flush();
    expect(mockSave.mock.calls.map(call => call[0])).toEqual(['first', 'new']);
  });

  it('does not publish a post completing after logout', async () => {
    let finish!: (sent: boolean) => void;
    mockRead = Promise.resolve('first');
    mockSave.mockReturnValueOnce(
      new Promise(resolve => {
        finish = resolve;
      }),
    );
    useAndroidPushRegistration();
    await flush();
    mockState = { ...mockState, auth: { ...mockState.auth, headers: { uid: 'new' } } };
    finish(true);
    await flush();
    expect(mockDispatch).not.toHaveBeenCalledWith({ type: 'confirmed', token: 'first' });
  });

  it('retries a failed Firebase read on return to the foreground', async () => {
    mockRead = Promise.reject(new Error('offline'));
    void mockRead.catch(() => {});
    useAndroidPushRegistration();
    await flush();
    mockRead = Promise.resolve('recovered');
    mockStateChange('background');
    mockStateChange('active');
    await flush();
    expect(mockSave.mock.calls.map(call => call[0])).toEqual(['recovered']);
  });

  it('removes both listeners when unmounted', () => {
    mockRead = new Promise(() => {});
    useAndroidPushRegistration();
    mockCleanup?.();
    mockCleanup = undefined;
    expect(mockRemove).toHaveBeenCalledTimes(1);
    expect(mockUnsubscribe).toHaveBeenCalledTimes(2);
  });

  it('clears a persisted native session when launched signed out', () => {
    mockState.auth.headers = null as never;
    mockState.auth.user = null as never;
    useAndroidPushRegistration();
    expect(clearConversationCardSession).toHaveBeenCalledTimes(1);
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('does not subscribe or register on iOS', async () => {
    Object.assign(Platform, { OS: 'ios' });
    mockRead = Promise.resolve('token');
    useAndroidPushRegistration();
    await flush();
    expect(mockSave).not.toHaveBeenCalled();
    expect(mockCleanup).toBeUndefined();
  });
});
