import { AppNavigationContainer } from '../index';

const mockState = {
  auth: { headers: { uid: 'x' }, user: { id: 1, account_id: 1, accounts: [{ id: 1 }, { id: 2 }] } },
  settings: { installationUrl: 'https://test/' },
};
const mockLink = 'https://test/app/accounts/1/conversations/2/3/Message';
const mockMessage = { data: { notification: '{}' } };
let mockOpen: (message: typeof mockMessage) => void;
let mockInitialUrl: string | null = null;
const mockResolve = jest.fn((..._args: unknown[]) => mockLink);
const mockSwitch = jest.fn();

jest.mock('react', () => {
  const actual = jest.requireActual('react');
  return { ...actual, useRef: () => ({ current: undefined }), useCallback: (fn: unknown) => fn };
});
jest.mock('react-native', () => ({
  TurboModuleRegistry: { get: () => null },
  ActivityIndicator: 'ActivityIndicator',
  View: 'View',
  StyleSheet: { create: (styles: unknown) => styles },
  Linking: {
    getInitialURL: () => Promise.resolve(mockInitialUrl),
    addEventListener: () => ({ remove: jest.fn() }),
  },
}));
jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: () => ({}),
  getInitialNotification: () => Promise.resolve(mockMessage),
  onNotificationOpenedApp: (_: unknown, callback: typeof mockOpen) => {
    mockOpen = callback;
    return jest.fn();
  },
  setBackgroundMessageHandler: jest.fn(),
}));
jest.mock('@react-navigation/native', () => ({
  NavigationContainer: 'NavigationContainer',
  DefaultTheme: { colors: {} },
  DarkTheme: { colors: {} },
  getStateFromPath: jest.fn(),
}));
jest.mock('react-native-keyboard-controller', () => ({ KeyboardProvider: 'KeyboardProvider' }));
jest.mock('expo-font', () => ({ useFonts: () => [true] }));
jest.mock('expo-splash-screen', () => ({ hideAsync: jest.fn() }));
jest.mock('@/theme/useTailwind', () => ({
  useTailwind: () => ({ isDark: false, color: () => '#fff' }),
}));
jest.mock('../tabs/AppTabs', () => ({ AppTabs: 'AppTabs' }));
jest.mock('@/screens/call', () => ({ OngoingCallBar: 'OngoingCallBar' }));
jest.mock('@/utils/callNotifications', () => ({ isCallPush: () => false }));
jest.mock('i18n', () => ({}));
jest.mock('@/utils/navigationUtils', () => ({ navigationRef: { current: null } }));
jest.mock('@/utils/pushUtils', () => ({
  conversationLinkFromFCM: (...args: unknown[]) => mockResolve(...args),
}));
jest.mock('@/utils/conversationUtils', () => ({ extractConversationIdFromUrl: jest.fn() }));
jest.mock('@/hooks', () => ({
  useAppDispatch: () => jest.fn(),
  useAppSelector: () => 'https://test/',
}));
jest.mock('@/store/settings/settingsSelectors', () => ({
  selectInstallationUrl: jest.fn(),
  selectLocale: jest.fn(),
}));
jest.mock('@/store/storeAccessor', () => ({ getStore: () => ({ getState: () => mockState }) }));
jest.mock('@/utils/accountUtils', () => ({
  resolveAccountSwitch: jest.fn(),
  switchAccount: (...args: unknown[]) => mockSwitch(...args),
}));
jest.mock('@/constants', () => ({ SSO_CALLBACK_URL: 'chatwootapp://sso' }));
jest.mock('react-native-gesture-handler', () => ({
  GestureHandlerRootView: 'GestureHandlerRootView',
}));
jest.mock('@/context', () => ({ RefsProvider: 'RefsProvider' }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaProvider: 'SafeAreaProvider' }));
jest.mock('@/utils/ssoUtils', () => ({
  SsoUtils: { parseCallbackUrl: jest.fn(), handleSsoCallback: jest.fn() },
}));
jest.mock('@/theme/fonts', () => ({ APP_FONTS: {} }));
jest.mock('@/hooks/useAndroidPushRegistration', () => ({ useAndroidPushRegistration: jest.fn() }));

describe('push navigation', () => {
  beforeEach(() => {
    mockInitialUrl = null;
    mockResolve.mockClear();
  });
  it('resolves initial and background taps against current state', async () => {
    const { linking } = AppNavigationContainer().props;
    expect(await linking.getInitialURL()).toBe(mockLink);
    const listener = jest.fn();
    const unsubscribe = linking.subscribe(listener);
    mockOpen(mockMessage);
    expect(listener).toHaveBeenCalledWith(mockLink);
    expect(mockResolve).toHaveBeenCalledTimes(2);
    expect(mockResolve).toHaveBeenCalledWith(mockMessage, mockState);
    unsubscribe();
  });
  it('accepts card taps only for accessible accounts and valid IDs', () => {
    const { linking } = AppNavigationContainer().props;
    expect(linking.getStateFromPath('conversation/1/42', {})).toEqual({
      routes: [{ name: 'ChatScreen', params: { conversationId: 42 } }],
    });
    expect(linking.getStateFromPath('conversation/3/42', {})).toBeUndefined();
    expect(linking.getStateFromPath('conversation/1/42/extra', {})).toBeUndefined();
    expect(linking.getStateFromPath('conversation/1/0', {})).toBeUndefined();
    mockSwitch.mockReturnValueOnce(true);
    expect(linking.getStateFromPath('/conversation/2/42', {})).toEqual({
      routes: [{ name: 'ChatScreen', params: { conversationId: 42 } }],
    });
    mockSwitch.mockReturnValueOnce(false);
    expect(linking.getStateFromPath('conversation/2/42', {})).toBeUndefined();
    const headers = mockState.auth.headers;
    mockState.auth.headers = null as never;
    expect(linking.getStateFromPath('conversation/1/42', {})).toBeUndefined();
    mockState.auth.headers = headers;
  });
  it('keeps external links ahead of initial pushes', async () => {
    mockInitialUrl = 'https://example.com/path';
    const { linking } = AppNavigationContainer().props;
    expect(await linking.getInitialURL()).toBe(mockInitialUrl);
    expect(mockResolve).not.toHaveBeenCalled();
  });
});
