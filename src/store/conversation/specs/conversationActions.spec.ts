import { conversationActions } from '../conversationActions';
import { ConversationService } from '../conversationService';
import { MESSAGE_STATUS } from '@/constants';
import type { Message } from '@/types';

const mockSnapshotCard = jest.fn();
const mockPruneCard = jest.fn();
jest.mock('@/services/voice/chatwootCalls', () => ({
  snapshotConversationCard: (...args: unknown[]) => mockSnapshotCard(...args),
  pruneConversationCard: (...args: unknown[]) => mockPruneCard(...args),
}));

jest.mock('@sentry/react-native', () => ({
  captureException: jest.fn(),
}));

jest.mock('@/i18n', () => ({
  t: (key: string) => key,
}));

jest.mock('../conversationService', () => ({
  ConversationService: {
    retryMessage: jest.fn(),
    markMessageRead: jest.fn(),
    sendMessage: jest.fn(),
  },
}));

const runThunk = async (message: Message) => {
  const dispatch = jest.fn();
  const thunk = conversationActions.retryMessage(message);
  await thunk(dispatch, () => ({}), undefined);
  return dispatch;
};

const addOrUpdateMessagePayloads = (dispatch: jest.Mock) =>
  dispatch.mock.calls
    .map(([action]) => action)
    .filter(action => action?.type === 'conversation/addOrUpdateMessage')
    .map(action => action.payload);

const failedMessage = (overrides: Partial<Message> = {}): Message =>
  ({
    id: 12,
    conversationId: 1,
    content: 'Hello',
    attachments: [],
    private: false,
    echoId: 'abcd1234',
    message: 'Hello',
    status: MESSAGE_STATUS.FAILED,
    contentAttributes: null,
    ...overrides,
  }) as unknown as Message;

describe('conversationActions.retryMessage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uses the retry endpoint when the message failed with an external error', async () => {
    // The retry endpoint renders the same message partial as create, so the response carries the
    // id and conversation_id needed to move the message out of the progress state
    (ConversationService.retryMessage as jest.Mock).mockResolvedValueOnce({
      id: 12,
      conversation_id: 1,
      content: 'Hello',
      content_attributes: {},
    });

    const message = failedMessage({
      contentAttributes: { externalError: 'Recipient unreachable' },
    } as Partial<Message>);
    const dispatch = await runThunk(message);

    expect(ConversationService.retryMessage).toHaveBeenCalledWith({
      conversationId: 1,
      messageId: 12,
    });
    expect(ConversationService.sendMessage).not.toHaveBeenCalled();

    const payloads = addOrUpdateMessagePayloads(dispatch);
    expect(payloads[0].status).toBe(MESSAGE_STATUS.PROGRESS);
    // Without a conversationId and id the reducer cannot place the message and the bubble would be
    // left stuck showing as sending
    expect(payloads[1]).toEqual(
      expect.objectContaining({
        id: 12,
        conversationId: 1,
        status: MESSAGE_STATUS.SENT,
      }),
    );
  });

  it('creates the message again when it never reached the server', async () => {
    (ConversationService.sendMessage as jest.Mock).mockResolvedValueOnce({
      id: 13,
      conversation_id: 1,
      content: 'Hello',
      echo_id: 'abcd1234',
    });

    const dispatch = await runThunk(failedMessage());

    expect(ConversationService.retryMessage).not.toHaveBeenCalled();
    expect(ConversationService.sendMessage).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ content: 'Hello', echo_id: 'abcd1234' }),
      { headers: { 'Content-Type': 'application/json' } },
    );

    const payloads = addOrUpdateMessagePayloads(dispatch);
    expect(payloads[0].status).toBe(MESSAGE_STATUS.PROGRESS);
    expect(payloads[1].status).toBe(MESSAGE_STATUS.SENT);
  });

  it('puts the message back into a failed state when the retry fails', async () => {
    (ConversationService.sendMessage as jest.Mock).mockRejectedValueOnce({
      response: { data: { errors: ['Network unreachable'] } },
    });

    const dispatch = await runThunk(failedMessage());

    const payloads = addOrUpdateMessagePayloads(dispatch);
    expect(payloads[0].status).toBe(MESSAGE_STATUS.PROGRESS);
    expect(payloads[1]).toEqual(
      expect.objectContaining({
        status: MESSAGE_STATUS.FAILED,
        meta: { error: 'Network unreachable' },
      }),
    );
  });
});

describe('conversationActions.markMessageRead', () => {
  it('preserves pushes received during the read request', async () => {
    let previews = [
      { id: '1', created: 9000 },
      { id: '2', created: 10000 },
    ];
    mockSnapshotCard.mockImplementation(() => previews.map(item => item.id));
    mockPruneCard.mockImplementation((_origin, _user, _account, _conversation, ids, boundary) => {
      previews = previews.filter(item => !ids.includes(item.id) || item.created >= boundary);
    });
    const state = {
      auth: { headers: { uid: 'x' }, user: { id: 7, account_id: 1 } },
      settings: { installationUrl: 'https://test/path' },
      notifications: { generation: 1, entities: {}, versions: {} },
    };
    const { promise, resolve: complete } = Promise.withResolvers<{
      conversationId: number;
      agentLastSeenAt: number;
    }>();
    (ConversationService.markMessageRead as jest.Mock).mockReturnValueOnce(promise);
    const task = conversationActions.markMessageRead({ conversationId: 12 })(
      jest.fn(),
      () => state as never,
      undefined,
    );
    previews.push({ id: '3', created: 8000 });
    complete({ conversationId: 12, agentLastSeenAt: 10 });
    await task;
    expect(mockPruneCard).toHaveBeenCalledWith(
      'https://test/path',
      '7',
      '1',
      '12',
      ['1', '2'],
      10000,
    );
    expect(previews.map(item => item.id)).toEqual(['2', '3']);
  });

  it('does not prune after failed requests or session changes', async () => {
    mockSnapshotCard.mockReturnValue(['1']);
    mockPruneCard.mockClear();
    const state = {
      auth: { headers: { uid: 'x' }, user: { id: 7, account_id: 1 } },
      settings: { installationUrl: 'https://test/path' },
      notifications: { generation: 1, entities: {}, versions: {} },
    };
    (ConversationService.markMessageRead as jest.Mock).mockRejectedValueOnce({
      response: { data: {} },
    });
    await conversationActions.markMessageRead({ conversationId: 12 })(
      jest.fn(),
      () => state as never,
      undefined,
    );
    const { promise, resolve: complete } = Promise.withResolvers<{
      conversationId: number;
      agentLastSeenAt: number;
    }>();
    (ConversationService.markMessageRead as jest.Mock).mockReturnValueOnce(promise);
    const task = conversationActions.markMessageRead({ conversationId: 12 })(
      jest.fn(),
      () => state as never,
      undefined,
    );
    state.notifications.generation++;
    complete({ conversationId: 12, agentLastSeenAt: 10 });
    await task;
    expect(mockPruneCard).not.toHaveBeenCalled();
  });
  it('only sends known unread notifications for the same conversation and account', async () => {
    (ConversationService.markMessageRead as jest.Mock).mockResolvedValue({ conversationId: 12 });
    const state = {
      auth: { user: { account_id: 1 } },
      notifications: {
        entities: {
          1: { id: 1, primaryActorType: 'Conversation', primaryActor: { id: 12 }, accountId: 1 },
          2: { id: 2, primaryActorType: 'Conversation', primaryActor: { id: 12 }, accountId: 2 },
          3: { id: 3, primaryActorType: 'Message', primaryActor: { id: 12 }, accountId: 1 },
        },
        versions: {},
      },
    };
    const dispatch = jest.fn();
    await conversationActions.markMessageRead({ conversationId: 12 })(
      dispatch,
      () => state as never,
      undefined,
    );
    expect(ConversationService.markMessageRead).toHaveBeenCalledWith({ conversationId: 12 });
    expect(dispatch.mock.calls.filter(([action]) => typeof action === 'function')).toHaveLength(1);
  });

  it('does not send notifications added or confirmed while the conversation request is pending', async () => {
    (ConversationService.markMessageRead as jest.Mock).mockResolvedValue({ conversationId: 12 });
    const state = {
      auth: { user: { id: 7, account_id: 1 } },
      notifications: {
        entities: {
          1: { id: 1, primaryActorType: 'Conversation', primaryActor: { id: 12 }, accountId: 1 },
        } as Record<
          number,
          {
            id: number;
            primaryActorType: string;
            primaryActor: { id: number };
            accountId: number;
            readAt?: string;
          }
        >,
        versions: {} as Record<number, number>,
      },
    };
    const dispatch = jest.fn();
    const task = conversationActions.markMessageRead({ conversationId: 12 })(
      dispatch,
      () => state as never,
      undefined,
    );
    state.notifications.entities[1].readAt = 'server';
    state.notifications.versions[1] = 1;
    state.notifications.entities[2] = {
      id: 2,
      primaryActorType: 'Conversation',
      primaryActor: { id: 12 },
      accountId: 1,
    };
    await task;
    expect(dispatch.mock.calls.filter(([action]) => typeof action === 'function')).toHaveLength(0);
  });

  it('does not send captured rows after an account reset back to the original account', async () => {
    (ConversationService.markMessageRead as jest.Mock).mockResolvedValue({ conversationId: 12 });
    const state = {
      auth: { user: { id: 7, account_id: 1 } },
      notifications: {
        generation: 1,
        entities: {
          1: { id: 1, primaryActorType: 'Conversation', primaryActor: { id: 12 }, accountId: 1 },
        },
        versions: {},
      },
    };
    const dispatch = jest.fn();
    const task = conversationActions.markMessageRead({ conversationId: 12 })(
      dispatch,
      () => state as never,
      undefined,
    );
    state.notifications.generation += 2;
    await task;
    expect(dispatch.mock.calls.filter(([action]) => typeof action === 'function')).toHaveLength(0);
  });
});
