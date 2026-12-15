import { Alert, Platform, Share } from 'react-native';
import ReactNativeBlobUtil from 'react-native-blob-util';
import * as Sharing from 'expo-sharing';
import i18n from '@/i18n';
import { errorMessage } from './errorUtils';

// 53-bit cyrb53 hash plus the URL length. A plain 32-bit string hash collides
// on trivial pairs such as 'Aa' / 'BB', which would make two attachments share
// one cache entry.
const hashUrl = (value: string): string => {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hash = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return `${hash.toString(36)}${value.length.toString(36)}`;
};

export const generateUniqueFileName = (url: string, originalFileName?: string): string => {
  const rawFileName = originalFileName || url.split('/').pop()?.split('?')[0] || 'media_attachment';
  const fileExtension = rawFileName.includes('.')
    ? rawFileName.substring(rawFileName.lastIndexOf('.'))
    : '';
  const baseFileName = rawFileName.includes('.')
    ? rawFileName.substring(0, rawFileName.lastIndexOf('.'))
    : rawFileName;

  const uniqueHash = hashUrl(url);

  return `${baseFileName}_${uniqueHash}${fileExtension}`;
};

export const getLocalFilePath = (url: string, originalFileName?: string): string => {
  const dirs = ReactNativeBlobUtil.fs.dirs;
  const uniqueFileName = generateUniqueFileName(url, originalFileName);
  // Use CacheDir with a share_ prefix so share downloads never collide with
  // in-flight DocumentDir preview downloads (e.g. FileBubblePreview).
  return `${dirs.CacheDir}/share_${uniqueFileName}`;
};

export const downloadAndShareMedia = async (dataUrl: string, fileName?: string): Promise<void> => {
  if (!dataUrl) return;

  const localFilePath = getLocalFilePath(dataUrl, fileName);
  // Give each call its own temporary file so concurrent shares of the same
  // attachment cannot delete or overwrite each other's in-flight transfer.
  const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const tempFilePath = `${localFilePath}.${uniqueSuffix}.tmp`;
  const { fs } = ReactNativeBlobUtil;

  try {
    let isValidCachedFile = false;
    if (await fs.exists(localFilePath)) {
      const stats = await fs.stat(localFilePath);
      isValidCachedFile = Number(stats.size) > 0;
      if (!isValidCachedFile) {
        await fs.unlink(localFilePath);
      }
    }

    if (!isValidCachedFile) {
      try {
        if (await fs.exists(tempFilePath)) {
          await fs.unlink(tempFilePath);
        }
      } catch {
        // Ignore pre-cleanup error
      }

      const response = await ReactNativeBlobUtil.config({
        overwrite: true,
        path: tempFilePath,
      }).fetch('GET', dataUrl);

      const { status } = response.info();
      if (status < 200 || status >= 300) {
        // A failed request can resolve with the server's error body instead of
        // throwing, so discard it rather than caching an error page as the file.
        throw new Error(`Failed to download attachment: HTTP ${status}`);
      }

      await fs.mv(tempFilePath, localFilePath);
    }

    // Percent-encode each path segment so reserved characters in an attachment
    // name (for example '#' or '?') cannot truncate the file URI.
    const fileUrl = `file://${localFilePath
      .split('/')
      .map(segment => encodeURIComponent(segment))
      .join('/')}`;

    if (Platform.OS === 'android') {
      await Sharing.shareAsync(fileUrl);
    } else {
      await Share.share({ url: fileUrl });
    }
  } catch {
    // If download or viewing fails, clean up temp file and potentially incomplete destination file
    try {
      if (await fs.exists(tempFilePath)) {
        await fs.unlink(tempFilePath);
      }
    } catch {
      // Ignore cleanup error
    }

    // If local download or file viewing fails, fallback to sharing the direct URL
    try {
      await Share.share(
        Platform.OS === 'ios' ? { url: dataUrl } : { message: dataUrl, url: dataUrl },
      );
    } catch (fallbackError) {
      Alert.alert(i18n.t('COMMON.ERROR_TITLE'), errorMessage(fallbackError));
    }
  }
};
