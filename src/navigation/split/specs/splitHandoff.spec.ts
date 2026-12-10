import {
  getUnfoldHandoff,
  handOffComposerToSplitView,
  handOffToSplitView,
  takeSplitHandoff,
} from '../splitHandoff';

describe('splitHandoff', () => {
  it('passes the contact along with the conversation, once', () => {
    handOffToSplitView(229, 218);
    expect(takeSplitHandoff()).toEqual({
      kind: 'conversation',
      conversationId: 229,
      contactId: 218,
    });
    expect(takeSplitHandoff()).toBeNull();
  });

  it('hands off an open composer with its contact', () => {
    handOffComposerToSplitView(218);
    expect(takeSplitHandoff()).toEqual({ kind: 'composer', contactId: 218 });
  });

  it('hands off a conversation without a contact', () => {
    handOffToSplitView(230);
    expect(takeSplitHandoff()).toEqual({
      kind: 'conversation',
      conversationId: 230,
      contactId: undefined,
    });
  });
});

describe('getUnfoldHandoff', () => {
  const stack = (...names: string[]) => names.map(name => ({ name }));

  it('returns to the split view with the contact after a folded contact flow', () => {
    expect(
      getUnfoldHandoff(stack('Tab', 'ChatScreen', 'ContactDetails', 'ChatScreen'), 218),
    ).toEqual({
      returnsToSplitView: true,
      contactId: 218,
    });
  });

  it('returns to the split view without a contact for a chat opened from the list', () => {
    expect(getUnfoldHandoff(stack('Tab', 'ChatScreen'), 218)).toEqual({
      returnsToSplitView: true,
      contactId: undefined,
    });
  });

  it('keeps a search stack in place', () => {
    expect(
      getUnfoldHandoff(stack('Tab', 'SearchScreen', 'ContactDetails', 'ChatScreen'), 218),
    ).toEqual({ returnsToSplitView: false, contactId: undefined });
  });
});
