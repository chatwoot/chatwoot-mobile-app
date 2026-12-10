import React, { type PropsWithChildren } from 'react';
import { View } from 'react-native';
import type { Asset } from 'react-native-image-picker';
import * as DropdownMenu from 'zeego/dropdown-menu';

import i18n from '@/i18n';
import {
  renderItem,
  type MenuItemSpec,
} from '@/screens/chat-screen/components/reply-box/replyMenuItem';
import { useHaptic } from '@/utils';
import {
  captureCameraAssets,
  isWithinUploadLimit,
  pickDocumentAssets,
  pickLibraryAssets,
} from '@/utils/attachmentPickerUtils';
import { showToast } from '@/utils/toastUtils';

// zeego Label types include web props.
const MenuLabel = DropdownMenu.Label as unknown as React.FC<{ children: string }>;

type AttachmentMenuProps = PropsWithChildren<{
  onAdd: (assets: Asset[]) => void;
}>;

export const AttachmentMenu = ({ onAdd, children }: AttachmentMenuProps) => {
  const haptic = useHaptic();

  const addPicked = async (pick: () => Promise<Asset[]>) => {
    const assets = await pick();
    const accepted = assets.filter(isWithinUploadLimit);
    if (accepted.length < assets.length) {
      showToast({ message: i18n.t('CONVERSATION.FILE_SIZE_LIMIT') });
    }
    if (accepted.length > 0) onAdd(accepted);
  };

  const items: MenuItemSpec[] = [
    {
      key: 'photos',
      title: i18n.t('CONVERSATION_ATTACHMENT.OPTIONS.PHOTOS'),
      icon: 'photo.on.rectangle',
      onSelect: () => addPicked(pickLibraryAssets),
    },
    {
      key: 'camera',
      title: i18n.t('CONVERSATION_ATTACHMENT.OPTIONS.CAMERA'),
      icon: 'camera',
      onSelect: () => addPicked(captureCameraAssets),
    },
    {
      key: 'attach_file',
      title: i18n.t('CONVERSATION_ATTACHMENT.OPTIONS.ATTACH_FILE'),
      icon: 'paperclip',
      onSelect: () => addPicked(pickDocumentAssets),
    },
  ];

  return (
    <DropdownMenu.Root onOpenChange={open => open && haptic?.()}>
      <DropdownMenu.Trigger asChild>
        <View accessibilityRole="button" accessibilityLabel={i18n.t('NEW_CONVERSATION.ATTACH')}>
          {children}
        </View>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Group>
          <MenuLabel>{i18n.t('NEW_CONVERSATION.ATTACHMENT_LIMIT')}</MenuLabel>
          {items.map(renderItem)}
        </DropdownMenu.Group>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
};
