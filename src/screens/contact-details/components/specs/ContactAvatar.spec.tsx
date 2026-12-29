import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Galeria } from '@nandorojo/galeria';
import { Image } from 'expo-image';
import { Avatar } from '@/components-next/common';
import { ContactAvatar } from '../ContactAvatar';

jest.mock('@/components-next/common', () => ({ Avatar: 'Avatar' }));
jest.mock('@/theme', () => ({ avatarTheme: { size: {} } }));
jest.mock('@/theme/useTailwind', () => ({ useTailwind: () => ({ style: () => ({}) }) }));
jest.mock('@/i18n', () => ({ t: (key: string) => key }));
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('@nandorojo/galeria', () => ({
  Galeria: Object.assign(({ children }: React.PropsWithChildren) => children, {
    Image: 'GalleryImage',
  }),
}));

it('only offers the viewer for a working contact photo and responds to a new URL', () => {
  let view!: TestRenderer.ReactTestRenderer;
  const avatar = (thumbnail: string) => <ContactAvatar name="Alex" thumbnail={thumbnail} />;
  act(() => {
    view = TestRenderer.create(avatar(''));
  });
  expect(view.root.findByType(Avatar).props.name).toBe('Alex');
  expect(view.root.findAllByType(Galeria)).toHaveLength(0);
  act(() => view.update(avatar('one')));
  expect(view.root.findByType(Galeria).props.urls).toEqual(['one']);
  act(() => view.root.findByType(Image).props.onError());
  expect(view.root.findAllByType(Galeria)).toHaveLength(0);
  act(() => view.update(avatar('two')));
  expect(view.root.findByType(Galeria).props.urls).toEqual(['two']);
});
