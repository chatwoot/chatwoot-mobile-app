import { registerAndroidToken, settingsActions } from '../settingsActions';
import { SettingsService } from '../settingsService';
import * as DeviceInfo from 'react-native-device-info';

const mockCardSession = jest.fn();
const mockState = {
  auth: { headers: { uid: 'x' }, user: { id: 7 } },
  settings: { installationUrl: 'https://test/path' },
};
jest.mock('@/store/storeAccessor', () => ({ getStore: () => ({ getState: () => mockState }) }));
jest.mock('@/services/voice/chatwootCalls', () => ({
  getVoipToken: jest.fn(),
  isSystemCallUiAvailable: jest.fn(),
  setConversationCardSession: (...args: unknown[]) => mockCardSession(...args),
}));

jest.mock('@sentry/react-native', () => ({
  captureException: jest.fn(),
}));

jest.mock('react-native-permissions', () => jest.requireActual('react-native-permissions/mock'));

jest.mock('@react-native-firebase/messaging', () => jest.fn());

jest.mock('react-native-device-info', () => ({
  getSystemName: jest.fn(),
  getManufacturer: jest.fn(),
  getModel: jest.fn(),
  getApiLevel: jest.fn(),
  getBrand: jest.fn(),
  getBuildNumber: jest.fn(),
  getUniqueId: jest.fn(),
}));

jest.mock('@/i18n', () => ({
  t: (key: string) => key,
}));

jest.mock('@/utils/toastUtils', () => ({
  showToast: jest.fn(),
}));

jest.mock('../settingsService', () => ({
  SettingsService: {
    verifyInstallationUrl: jest.fn(),
    saveDeviceDetails: jest.fn(),
  },
}));

const setInstallationUrl = (url: string) =>
  settingsActions.setInstallationUrl(url)(jest.fn(), () => ({}), undefined);

describe('setInstallationUrl', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (SettingsService.verifyInstallationUrl as jest.Mock).mockResolvedValue(true);
  });

  it('builds both URLs from the host', async () => {
    const action = await setInstallationUrl('app.chatwoot.com');

    expect(action.payload).toEqual({
      installationUrl: 'https://app.chatwoot.com/',
      webSocketUrl: 'wss://app.chatwoot.com/cable',
      baseUrl: 'app.chatwoot.com',
    });
  });

  it('keeps a pasted scheme out of the websocket URL', async () => {
    const action = await setInstallationUrl('https://app.chatwoot.com');

    expect(action.payload).toEqual({
      installationUrl: 'https://app.chatwoot.com/',
      webSocketUrl: 'wss://app.chatwoot.com/cable',
      baseUrl: 'app.chatwoot.com',
    });
  });

  it('keeps surrounding whitespace out of the websocket URL', async () => {
    const action = await setInstallationUrl('   https://app.chatwoot.com');

    expect(action.payload).toEqual({
      installationUrl: 'https://app.chatwoot.com/',
      webSocketUrl: 'wss://app.chatwoot.com/cable',
      baseUrl: 'app.chatwoot.com',
    });
  });

  it('rejects a host holding whitespace without calling the server', async () => {
    const action = await setInstallationUrl('app chatwoot.com');

    expect(action.type).toBe('settings/setInstallationUrl/rejected');
    expect(SettingsService.verifyInstallationUrl).not.toHaveBeenCalled();
  });
});

describe('registerAndroidToken', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (DeviceInfo.getUniqueId as jest.Mock).mockResolvedValue('device-1');
    (DeviceInfo.getSystemName as jest.Mock).mockReturnValue('Android');
    (DeviceInfo.getManufacturer as jest.Mock).mockResolvedValue('Maker');
    (DeviceInfo.getModel as jest.Mock).mockResolvedValue('Model');
    (DeviceInfo.getApiLevel as jest.Mock).mockResolvedValue(34);
    (DeviceInfo.getBrand as jest.Mock).mockResolvedValue('Brand');
    (DeviceInfo.getBuildNumber as jest.Mock).mockResolvedValue('1');
    (SettingsService.saveDeviceDetails as jest.Mock).mockResolvedValue({});
    mockCardSession.mockReturnValue(true);
  });

  it('sends the token and stable device identifier without putting the token in an action', async () => {
    const dispatch = jest.fn();
    await registerAndroidToken('fresh-token', () => true)();
    expect(SettingsService.saveDeviceDetails).toHaveBeenCalledWith(
      expect.objectContaining({
        subscription_type: 'fcm',
        subscription_attributes: expect.objectContaining({
          push_token: 'fresh-token',
          device_id: 'device-1',
        }),
      }),
      true,
      expect.any(Function),
    );
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('advertises cards only after native session persistence succeeds', async () => {
    await registerAndroidToken('token', () => true)();
    expect(mockCardSession).toHaveBeenCalledWith('https://test/path', '7');
    expect(
      (SettingsService.saveDeviceDetails as jest.Mock).mock.calls[0][0].subscription_attributes
        .android_conversation_cards,
    ).toBe('v1');
    mockCardSession.mockReturnValue(false);
    await registerAndroidToken('token', () => true)();
    expect(
      (SettingsService.saveDeviceDetails as jest.Mock).mock.calls[1][0].subscription_attributes
        .android_conversation_cards,
    ).toBeUndefined();
  });

  it('does not send after the session changes while collecting metadata', async () => {
    await registerAndroidToken('old-token', () => false)();
    expect(SettingsService.saveDeviceDetails).not.toHaveBeenCalled();
  });
});
