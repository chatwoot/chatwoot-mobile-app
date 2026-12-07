import { ActionCable, Cable } from '@kesha-antonov/react-native-action-cable';

const cable = new Cable({});
const channelName = 'RoomChannel';
const PRESENCE_INTERVAL = 20000;

export interface ActionCableEvent<T = unknown> {
  event: string;
  data: T;
}

class BaseActionCableConnector {
  protected events: { [key: string]: (data: unknown) => void };
  protected accountId: number;
  private consumer: ReturnType<typeof ActionCable.createConsumer>;
  private presenceInterval: ReturnType<typeof setInterval>;
  private active = true;
  private hasConnected = false;

  onReconnect: () => void = () => {};
  onDisconnect: () => void = () => {};

  constructor(pubSubToken: string, webSocketUrl: string, accountId: number, userId: number) {
    const connectActionCable = ActionCable.createConsumer(webSocketUrl);
    this.consumer = connectActionCable;

    const channel = cable.setChannel(
      channelName,
      connectActionCable.subscriptions.create(
        {
          channel: channelName,
          pubsub_token: pubSubToken,
          account_id: accountId,
          user_id: userId,
        },
        {
          updatePresence(): void {
            this.perform('update_presence');
          },
        },
      ),
    );

    channel.on('received', this.onReceived);
    channel.on('connected', this.handleConnected);
    channel.on('disconnected', this.handleDisconnected);

    this.events = {};
    this.accountId = accountId;

    this.presenceInterval = setInterval(() => {
      channel.perform('update_presence');
    }, PRESENCE_INTERVAL);
  }

  disconnect = (): void => {
    this.active = false;
    clearInterval(this.presenceInterval);
    this.consumer.disconnect();
  };

  ensureConnected = (): void => {
    this.consumer.ensureActiveConnection();
  };

  protected isAValidEvent = (data: unknown): boolean => {
    const { account_id } = data as { account_id: number };
    return this.accountId === account_id;
  };

  private onReceived = ({ event, data }: ActionCableEvent = { event: '', data: null }): void => {
    if (this.active && data && this.isAValidEvent(data)) {
      if (this.events[event] && typeof this.events[event] === 'function') {
        this.events[event](data);
      }
    }
  };

  private handleConnected = (): void => {
    if (!this.active) return;
    console.log('Connected to ActionCable');
    if (this.hasConnected) this.onReconnect();
    this.hasConnected = true;
  };

  private handleDisconnected = (): void => {
    if (!this.active) return;
    console.log('Disconnected from ActionCable');
    this.onDisconnect();
  };
}

export default BaseActionCableConnector;
