import { useTailwind } from '@/theme/useTailwind';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Asset } from 'react-native-image-picker';

import { Icon } from '@/components-next';
import i18n from '@/i18n';
import { CloseIcon, DocumentAttachmentIcon } from '@/svg-icons';
import { formatFileSize } from '@/utils/fileUtils';

type AttachmentChipProps = {
  attachment: Asset;
  onRemove: () => void;
};

export const AttachmentChip = ({ attachment, onRemove }: AttachmentChipProps) => {
  const tailwind = useTailwind();
  const name = attachment.fileName || attachment.uri || '';
  return (
    <View
      style={tailwind.style(
        'flex-row items-center gap-2 rounded-lg border-[0.5px] border-blackA-A6 pl-3 pr-2.5 py-2',
      )}>
      <DocumentAttachmentIcon />
      <Text
        numberOfLines={1}
        style={tailwind.style('flex-1 text-sm font-inter-420-20 text-gray-950')}>
        {name}
      </Text>
      {attachment.fileSize ? (
        <Text style={tailwind.style('text-[13px] font-inter-420-20 text-gray-700')}>
          {formatFileSize(attachment.fileSize)}
        </Text>
      ) : null}
      <Pressable
        onPress={onRemove}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={i18n.t('NEW_CONVERSATION.REMOVE_ATTACHMENT', { name })}>
        <Icon icon={<CloseIcon stroke={tailwind.color('text-gray-700')} />} size={14} />
      </Pressable>
    </View>
  );
};
