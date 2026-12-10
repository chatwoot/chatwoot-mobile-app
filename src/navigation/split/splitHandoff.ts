import { useEffect, useState } from 'react';

export type SplitHandoff =
  | { kind: 'conversation'; conversationId: number; contactId?: number }
  | { kind: 'composer'; contactId?: number };

let pending: SplitHandoff | null = null;
const listeners = new Set<() => void>();

const handOff = (next: SplitHandoff) => {
  pending = next;
  listeners.forEach(listener => listener());
};

export const handOffToSplitView = (conversationId: number, contactId?: number) => {
  handOff({ kind: 'conversation', conversationId, contactId });
};

export const handOffComposerToSplitView = (contactId?: number) => {
  handOff({ kind: 'composer', contactId });
};

const SPLIT_VIEW_STACK = ['ChatScreen', 'ContactDetails'];

// Unfolding returns to the split view only when chats and contacts are all that sit above the tabs.
export const getUnfoldHandoff = (routes: { name: string }[], contactId?: number) => {
  const returnsToSplitView =
    routes[0]?.name === 'Tab' &&
    routes.slice(1).every(route => SPLIT_VIEW_STACK.includes(route.name));
  const openedFromContact = routes[routes.length - 2]?.name === 'ContactDetails';
  return {
    returnsToSplitView,
    contactId: returnsToSplitView && openedFromContact ? contactId : undefined,
  };
};

export const takeSplitHandoff = () => {
  const next = pending;
  pending = null;
  return next;
};

export const useSplitHandoffSignal = () => {
  const [signal, setSignal] = useState(0);
  useEffect(() => {
    const listener = () => setSignal(value => value + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return signal;
};
