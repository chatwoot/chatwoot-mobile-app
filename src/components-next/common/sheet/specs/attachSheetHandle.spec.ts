import { createRef } from 'react';

import { attachSheetHandle } from '../attachSheetHandle';

type Handle = { name: string };

describe('attachSheetHandle', () => {
  it('gives a shared ref back to the sheet underneath when the top one unmounts', () => {
    const shared = createRef<Handle>();
    const list = { name: 'list' };
    const chat = { name: 'chat' };

    const detachList = attachSheetHandle(shared, list);
    expect(shared.current).toBe(list);

    // A pushed screen mounts its own sheet on the same ref and takes it over.
    const detachChat = attachSheetHandle(shared, chat);
    expect(shared.current).toBe(chat);

    // Leaving that screen hands the ref back instead of clearing it.
    detachChat();
    expect(shared.current).toBe(list);

    detachList();
    expect(shared.current).toBeNull();
  });

  it('keeps the newest sheet when an older one unmounts first', () => {
    const shared = createRef<Handle>();
    const first = { name: 'first' };
    const second = { name: 'second' };

    const detachFirst = attachSheetHandle(shared, first);
    const detachSecond = attachSheetHandle(shared, second);

    detachFirst();
    expect(shared.current).toBe(second);
    detachSecond();
    expect(shared.current).toBeNull();
  });

  it('supports callback refs and no ref', () => {
    const calls: (Handle | null)[] = [];
    const handle = { name: 'only' };

    const detach = attachSheetHandle<Handle>(value => calls.push(value), handle);
    detach();
    expect(calls).toEqual([handle, null]);

    expect(() => attachSheetHandle<Handle>(null, handle)()).not.toThrow();
  });
});
