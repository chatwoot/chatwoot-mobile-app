import reducer, { addConversation } from '@/store/conversation/conversationSlice';
import { conversationActions } from '@/store/conversation/conversationActions';
import { conversation } from '@/store/conversation/specs/conversationMockData';

describe('conversation recovery', () => {
  it('preserves open messages while updating list metadata', () => {
    const held = { ...conversation, messages: [{ id: 7, createdAt: 1 }] } as typeof conversation;
    let state = reducer(undefined, addConversation(held));
    state = reducer(
      state,
      conversationActions.fetchConversations.fulfilled(
        {
          conversations: [
            {
              ...conversation,
              messages: [],
              unreadCount: 4,
              meta: { sender: { name: 'Updated' } },
            },
          ],
          meta: {},
        } as never,
        'request',
        { status: 'open', assigneeType: 'all', sortBy: 'latest', page: 1, recovery: true },
      ),
    );
    expect(state.entities[conversation.id]?.messages).toEqual(held.messages);
    expect(state.entities[conversation.id]?.unreadCount).toBe(4);
    expect(state.entities[conversation.id]?.meta.sender.name).toBe('Updated');
    expect(state.entities[conversation.id]?.meta.sender.id).toBe(conversation.meta.sender.id);
  });
});
