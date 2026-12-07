import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import { apiService, type AccountScopedRequestConfig } from '../APIService';

const mockDispatch = jest.fn();
const mockGetState = jest.fn(() => ({
  auth: {
    headers: { 'access-token': 'current-token', uid: 'current-user', client: 'current-client' },
    user: { account_id: 1 },
  },
  settings: { installationUrl: 'https://current.example/' },
}));

jest.mock('@/store/storeAccessor', () => ({
  getStore: () => ({ getState: mockGetState, dispatch: mockDispatch }),
}));
jest.mock('expo-constants', () => ({ expoConfig: { version: 'test' } }));
jest.mock('expo-device', () => ({ osVersion: 'test', modelName: 'test' }));
jest.mock('react-native', () => ({
  Platform: { OS: 'android', Version: 34 },
  TurboModuleRegistry: { get: () => null },
}));
jest.mock('@/i18n', () => ({ t: (key: string) => key }));
jest.mock('@/utils/toastUtils', () => ({ showToast: jest.fn() }));

describe('notification subscription session guard', () => {
  beforeEach(() => {
    mockDispatch.mockClear();
    mockGetState.mockClear();
  });

  it('rejects a stale session before binding current credentials or sending a request', async () => {
    let current = true;
    const adapter = jest.fn();
    const config: AccountScopedRequestConfig = { adapter, sessionCurrent: () => current };
    const request = apiService.post('notification_subscriptions', {}, config);
    current = false;

    await expect(request).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    expect(adapter).not.toHaveBeenCalled();
    expect(mockGetState).not.toHaveBeenCalled();
  });

  it('does not log out the current session for a previous session’s late 401', async () => {
    let current = true;
    let rejectRequest!: (error: AxiosError) => void;
    let boundConfig!: InternalAxiosRequestConfig;
    let notifyStarted!: () => void;
    const started = new Promise<void>(resolve => {
      notifyStarted = resolve;
    });
    const adapter: AxiosAdapter = config => {
      boundConfig = config;
      notifyStarted();
      return new Promise((_, reject) => {
        rejectRequest = reject;
      });
    };
    const config: AccountScopedRequestConfig = { adapter, sessionCurrent: () => current };
    const request = apiService.post('notification_subscriptions', {}, config);
    await started;
    current = false;
    rejectRequest(
      new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', boundConfig, undefined, {
        data: {},
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config: boundConfig,
      }),
    );

    await expect(request).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    expect(mockDispatch).not.toHaveBeenCalled();
  });

  it('binds current installation and credentials to an unguarded request', async () => {
    const adapter: AxiosAdapter = async config => ({
      data: {},
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    });
    const response = await apiService.post('notification_subscriptions', {}, { adapter });
    expect(response.config.baseURL).toBe('https://current.example/');
    expect(response.config.url).toBe('api/v1/notification_subscriptions');
    expect(response.config.headers['access-token']).toBe('current-token');
    expect(response.config.headers.uid).toBe('current-user');
  });
});
