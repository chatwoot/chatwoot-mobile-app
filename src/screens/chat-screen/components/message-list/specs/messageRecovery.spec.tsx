import { conversationActions } from '@/store/conversation/conversationActions';
import { ConversationService } from '@/store/conversation/conversationService';

jest.mock('@/i18n', () => ({ t: (key: string) => key }));
jest.mock('@sentry/react-native', () => ({ captureException: jest.fn() }));
jest.mock('@/store/conversation/conversationService', () => ({
  ConversationService: { fetchPreviousMessages: jest.fn() },
}));

const fetchMessages = ConversationService.fetchPreviousMessages as jest.Mock;
const response = (ids: number[]) => ({
  conversationId: 1,
  meta: {},
  messages: ids.map(id => ({ id })),
});

describe('message recovery', () => {
  beforeEach(() => jest.clearAllMocks());

  it('uses one request for an unsaturated after page', async () => {
    fetchMessages.mockResolvedValueOnce(response([3, 2]));
    const result = await conversationActions.recoverMessages({ conversationId: 1, afterId: 1 })(
      jest.fn(),
      () => ({}),
      undefined,
    );
    expect(conversationActions.recoverMessages.fulfilled.match(result)).toBe(true);
    expect(fetchMessages).toHaveBeenCalledTimes(1);
  });

  it('stops before requesting an interval when cancelled', async () => {
    const { promise, resolve } = Promise.withResolvers<{
      conversationId: number;
      meta: object;
      messages: { id: number }[];
    }>();
    fetchMessages.mockReturnValueOnce(promise);
    const request = conversationActions.recoverMessages({ conversationId: 1, afterId: 1 })(
      jest.fn(),
      () => ({}),
      undefined,
    );
    request.abort();
    resolve(response(Array.from({ length: 100 }, (_, index) => index + 2)));
    const result = await request;
    expect(conversationActions.recoverMessages.rejected.match(result)).toBe(true);
    expect(fetchMessages).toHaveBeenCalledTimes(1);
    expect(fetchMessages.mock.calls[0][1].aborted).toBe(true);
  });

  it('splits saturated, unordered intervals without skipping IDs', async () => {
    const ids = Array.from({ length: 1001 }, (_, index) => index + 2).reverse();
    const source = [...ids, 1, Number.MAX_SAFE_INTEGER];
    fetchMessages.mockImplementation(async ({ afterId, beforeId }) => {
      const selected = source.filter(id =>
        beforeId == null ? id > afterId : id >= afterId && id < beforeId,
      );
      return response(selected.slice(0, beforeId == null ? 100 : 1000));
    });
    const result = await conversationActions.recoverMessages({ conversationId: 1, afterId: 1 })(
      jest.fn(),
      () => ({}),
      undefined,
    );
    if (!conversationActions.recoverMessages.fulfilled.match(result))
      throw new Error('Recovery failed');
    expect(result.payload.messages.map(message => message.id).sort((a, b) => a - b)).toEqual(
      [...ids].reverse(),
    );
    expect(fetchMessages).toHaveBeenCalledTimes(4);
    expect(fetchMessages.mock.calls[1][0]).toEqual({
      conversationId: 1,
      afterId: 2,
      beforeId: Number.MAX_SAFE_INTEGER,
    });
    const left = fetchMessages.mock.calls[2][0];
    const right = fetchMessages.mock.calls[3][0];
    expect(left.beforeId).toBe(right.afterId);
  });
});
