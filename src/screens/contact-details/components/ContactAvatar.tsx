import React, { useState } from 'react';
import { Image } from 'expo-image';
import { Galeria } from '@nandorojo/galeria';

import { Avatar } from '@/components-next/common';
import { avatarTheme } from '@/theme';
import { useTailwind } from '@/theme/useTailwind';
import i18n from '@/i18n';

type Props = { name: string; thumbnail: string };

export const ContactAvatar = ({ name, thumbnail }: Props) => {
  const tailwind = useTailwind();
  const [failedUrl, setFailedUrl] = useState<string>();

  if (!thumbnail || failedUrl === thumbnail) {
    return <Avatar size="4xl" name={name} />;
  }

  // Galeria needs the image itself as its direct child on iOS.
  return (
    <Galeria urls={[thumbnail]}>
      <Galeria.Image>
        <Image
          accessible
          accessibilityRole="button"
          accessibilityLabel={i18n.t('CONTACT_DETAILS.VIEW_PHOTO')}
          source={{ uri: thumbnail }}
          style={tailwind.style(avatarTheme.size['4xl'], avatarTheme.circular, 'bg-gray-100')}
          onError={() => setFailedUrl(thumbnail)}
        />
      </Galeria.Image>
    </Galeria>
  );
};
