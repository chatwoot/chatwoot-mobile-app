import React from 'react';
import { TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ContactName } from '../ContactName';

jest.mock('@/theme/useTailwind', () => ({ useTailwind: () => ({ style: () => ({}) }) }));
jest.mock('@/i18n', () => ({ t: (key: string) => key }));

it('rejects blank and unchanged names and keeps a failed edit open for retry', async () => {
  const save = jest
    .fn()
    .mockRejectedValueOnce(new Error('failed'))
    .mockResolvedValueOnce(undefined);
  let view!: TestRenderer.ReactTestRenderer;
  act(() => {
    view = TestRenderer.create(<ContactName name="Alex" onSave={save} />);
  });
  const input = () => view.root.findByType(TextInput);
  act(() => view.root.findAllByProps({ accessibilityRole: 'button' })[0].props.onPress());
  for (const text of ['  ', ' Alex ']) {
    act(() => input().props.onChangeText(text));
    await act(async () => {
      await input().props.onSubmitEditing();
    });
  }
  expect(save).not.toHaveBeenCalled();
  act(() => input().props.onChangeText('  Alex Chen '));
  await act(async () => {
    await input().props.onSubmitEditing();
  });
  expect(save).toHaveBeenCalledWith('Alex Chen');
  expect(input().props.value).toBe('  Alex Chen ');
  await act(async () => {
    await input().props.onSubmitEditing();
  });
  expect(view.root.findAllByType(TextInput)).toHaveLength(0);
});

it('does not offer editing without a contact to save', () => {
  let view!: TestRenderer.ReactTestRenderer;
  act(() => {
    view = TestRenderer.create(<ContactName name="Alex" />);
  });
  expect(view.root.findAllByProps({ accessibilityRole: 'button' })).toHaveLength(0);
});
