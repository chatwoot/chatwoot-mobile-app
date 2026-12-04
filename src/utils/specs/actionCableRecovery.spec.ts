import BaseActionCableConnector from '../baseActionCableConnector';

const mockChannels: Record<string, () => void>[] = [];
const mockDisconnect = jest.fn();
const mockEnsureActiveConnection = jest.fn();

jest.mock('@kesha-antonov/react-native-action-cable', () => ({
  ActionCable: {
    createConsumer: () => ({
      disconnect: mockDisconnect,
      ensureActiveConnection: mockEnsureActiveConnection,
      subscriptions: { create: () => ({}) },
    }),
  },
  Cable: jest.fn().mockImplementation(() => ({
    setChannel: () => {
      const handlers: Record<string, () => void> = {};
      mockChannels.push(handlers);
      return {
        on: (event: string, listener: () => void) => {
          handlers[event] = listener;
        },
        perform: jest.fn(),
      };
    },
  })),
}));

describe('ActionCable subscription recovery', () => {
  beforeEach(() => {
    mockChannels.length = 0;
    jest.clearAllMocks();
    jest.useFakeTimers();
  });
  afterEach(() => jest.useRealTimers());

  it('signals reconnection only after the subscription was connected', () => {
    const connector = new BaseActionCableConnector('token', 'wss://example.test', 1, 1);
    connector.onReconnect = jest.fn();
    mockChannels[0].connected();
    expect(connector.onReconnect).not.toHaveBeenCalled();
    mockChannels[0].disconnected();
    mockChannels[0].connected();
    expect(connector.onReconnect).toHaveBeenCalledTimes(1);
    connector.disconnect();
    mockChannels[0].connected();
    expect(connector.onReconnect).toHaveBeenCalledTimes(1);
  });

  it('ignores callbacks from retired sessions even after returning to the same account', () => {
    const first = new BaseActionCableConnector('a', 'wss://example.test', 1, 1);
    first.onReconnect = jest.fn();
    mockChannels[0].connected();
    first.disconnect();
    const second = new BaseActionCableConnector('b', 'wss://example.test', 2, 1);
    mockChannels[1].connected();
    second.disconnect();
    const third = new BaseActionCableConnector('a', 'wss://example.test', 1, 1);
    third.onReconnect = jest.fn();
    mockChannels[2].connected();
    mockChannels[0].disconnected();
    mockChannels[0].connected();
    expect(first.onReconnect).not.toHaveBeenCalled();
    expect(third.onReconnect).not.toHaveBeenCalled();
    third.disconnect();
  });
});
