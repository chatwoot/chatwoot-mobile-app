import { Platform, Share, Alert } from 'react-native';
import ReactNativeBlobUtil from 'react-native-blob-util';
import * as Sharing from 'expo-sharing';
import {
  generateUniqueFileName,
  getLocalFilePath,
  downloadAndShareMedia,
} from '../mediaShareUtils';

jest.mock('react-native-blob-util', () => {
  const fetchMock = jest.fn().mockResolvedValue({
    path: () => '/mock/dir/file.png.tmp',
    info: () => ({ status: 200 }),
  });
  const configMock = jest.fn().mockReturnValue({ fetch: fetchMock });
  return {
    fs: {
      dirs: {
        DocumentDir: '/mock/dir',
        CacheDir: '/mock/cache',
      },
      exists: jest.fn(),
      stat: jest.fn().mockResolvedValue({ size: 1024 }),
      unlink: jest.fn(),
      mv: jest.fn().mockResolvedValue(undefined),
    },
    config: configMock,
  };
});

jest.mock('expo-sharing', () => ({
  shareAsync: jest.fn().mockResolvedValue(undefined),
}));

describe('mediaShareUtils', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  describe('generateUniqueFileName', () => {
    it('creates deterministic unique file name preserving extension', () => {
      const url = 'https://chatwoot.com/attachments/photo.png';
      const name1 = generateUniqueFileName(url, 'custom_photo.png');
      const name2 = generateUniqueFileName(url, 'custom_photo.png');

      expect(name1).toBe(name2);
      expect(name1).toMatch(/^custom_photo_[a-z0-9]+\.png$/);
    });

    it('produces different names for URLs that collide under a 32-bit hash', () => {
      const a = generateUniqueFileName('https://chatwoot.com/x/Aa/file', 'file.png');
      const b = generateUniqueFileName('https://chatwoot.com/x/BB/file', 'file.png');

      expect(a).not.toBe(b);
    });

    it('falls back to URL filename when originalFileName is not provided', () => {
      const url = 'https://chatwoot.com/attachments/avatar.jpg?query=1';
      const name = generateUniqueFileName(url);

      expect(name).toMatch(/^avatar_[a-z0-9]+\.jpg$/);
    });
  });

  describe('getLocalFilePath', () => {
    it('returns path in CacheDir with a share_ prefix', () => {
      const url = 'https://chatwoot.com/img.png';
      const path = getLocalFilePath(url, 'img.png');
      expect(path.startsWith('/mock/cache/share_img_')).toBe(true);
      expect(path.endsWith('.png')).toBe(true);
    });
  });

  describe('downloadAndShareMedia', () => {
    it('does nothing when dataUrl is empty', async () => {
      await downloadAndShareMedia('');
      expect(ReactNativeBlobUtil.fs.exists).not.toHaveBeenCalled();
      expect(Share.share).not.toHaveBeenCalled();
      expect(Sharing.shareAsync).not.toHaveBeenCalled();
    });

    it('downloads file if not cached and shares local file URI on iOS', async () => {
      const originalOS = Platform.OS;
      Platform.OS = 'ios';

      try {
        (ReactNativeBlobUtil.fs.exists as jest.Mock).mockResolvedValue(false);

        await downloadAndShareMedia('https://chatwoot.com/sample.png', 'sample.png');

        expect(ReactNativeBlobUtil.config).toHaveBeenCalledWith(
          expect.objectContaining({
            overwrite: true,
            path: expect.stringMatching(/\.tmp$/),
          }),
        );
        expect(Share.share).toHaveBeenCalledWith({
          url: expect.stringMatching(/^file:\/\/\/mock\/cache\/share_sample_/),
        });
      } finally {
        Platform.OS = originalOS;
      }
    });

    it('percent-encodes reserved characters in the shared file URI', async () => {
      const originalOS = Platform.OS;
      Platform.OS = 'ios';
      (ReactNativeBlobUtil.fs.exists as jest.Mock).mockResolvedValue(true);

      try {
        await downloadAndShareMedia('https://chatwoot.com/report#1?.pdf', 'report#1?.pdf');

        expect(Share.share).toHaveBeenCalledWith({
          url: expect.stringMatching(/^file:\/\/\/mock\/cache\/share_report%231%3F_/),
        });
      } finally {
        Platform.OS = originalOS;
      }
    });

    it('discards a non-2xx download and falls back to the direct URL', async () => {
      const originalOS = Platform.OS;
      Platform.OS = 'ios';
      (ReactNativeBlobUtil.config as jest.Mock).mockReturnValue({
        fetch: jest.fn().mockResolvedValue({ info: () => ({ status: 404 }) }),
      });
      (ReactNativeBlobUtil.fs.exists as jest.Mock).mockImplementation((path: string) =>
        Promise.resolve(path.endsWith('.tmp')),
      );

      try {
        await downloadAndShareMedia('https://chatwoot.com/expired.png', 'expired.png');

        expect(ReactNativeBlobUtil.fs.mv).not.toHaveBeenCalled();
        expect(ReactNativeBlobUtil.fs.unlink).toHaveBeenCalledWith(expect.stringMatching(/\.tmp$/));
        expect(Share.share).toHaveBeenCalledWith({ url: 'https://chatwoot.com/expired.png' });
      } finally {
        Platform.OS = originalOS;
      }
    });

    it('uses existing file without re-downloading if already cached on iOS', async () => {
      const originalOS = Platform.OS;
      Platform.OS = 'ios';

      try {
        (ReactNativeBlobUtil.fs.exists as jest.Mock).mockResolvedValue(true);

        await downloadAndShareMedia('https://chatwoot.com/sample.png', 'sample.png');

        expect(ReactNativeBlobUtil.config).not.toHaveBeenCalled();
        expect(Share.share).toHaveBeenCalledWith({
          url: expect.stringMatching(/^file:\/\/\/mock\/cache\/share_sample_/),
        });
      } finally {
        Platform.OS = originalOS;
      }
    });

    it('uses a distinct temporary path for concurrent downloads of the same attachment', async () => {
      const fetchMock = jest.fn().mockResolvedValue({ info: () => ({ status: 200 }) });
      (ReactNativeBlobUtil.config as jest.Mock).mockReturnValue({ fetch: fetchMock });
      (ReactNativeBlobUtil.fs.exists as jest.Mock).mockResolvedValue(false);

      await Promise.all([
        downloadAndShareMedia('https://chatwoot.com/same.png', 'same.png'),
        downloadAndShareMedia('https://chatwoot.com/same.png', 'same.png'),
      ]);

      const tempPaths = (ReactNativeBlobUtil.config as jest.Mock).mock.calls.map(
        call => call[0].path,
      );
      expect(tempPaths).toHaveLength(2);
      expect(new Set(tempPaths).size).toBe(2);
    });

    it('shares local file URI via expo-sharing share intent on Android', async () => {
      const originalOS = Platform.OS;
      Platform.OS = 'android';

      try {
        (ReactNativeBlobUtil.fs.exists as jest.Mock).mockResolvedValue(true);

        await downloadAndShareMedia('https://chatwoot.com/video.mp4', 'video.mp4');

        expect(Sharing.shareAsync).toHaveBeenCalledWith(
          expect.stringMatching(/^file:\/\/\/mock\/cache\/share_video_/),
        );
        expect(Share.share).not.toHaveBeenCalled();
      } finally {
        Platform.OS = originalOS;
      }
    });

    it('cleans up incomplete temporary file if download fails', async () => {
      const fetchMock = jest.fn().mockRejectedValue(new Error('Network error'));
      (ReactNativeBlobUtil.config as jest.Mock).mockReturnValue({ fetch: fetchMock });
      (ReactNativeBlobUtil.fs.exists as jest.Mock).mockImplementation((path: string) => {
        if (path.endsWith('.tmp')) {
          return Promise.resolve(true);
        }
        return Promise.resolve(false);
      });

      await downloadAndShareMedia('https://chatwoot.com/broken.png', 'broken.png');

      expect(ReactNativeBlobUtil.fs.unlink).toHaveBeenCalledWith(expect.stringMatching(/\.tmp$/));
      expect(Share.share).toHaveBeenCalledWith({
        url: 'https://chatwoot.com/broken.png',
      });
    });

    it('falls back to direct Share.share if local download or viewer throws', async () => {
      const originalOS = Platform.OS;
      Platform.OS = 'android';

      try {
        (ReactNativeBlobUtil.fs.exists as jest.Mock).mockRejectedValue(new Error('FS error'));

        await downloadAndShareMedia('https://chatwoot.com/doc.pdf', 'doc.pdf');

        expect(Share.share).toHaveBeenCalledWith({
          url: 'https://chatwoot.com/doc.pdf',
          message: 'https://chatwoot.com/doc.pdf',
        });
      } finally {
        Platform.OS = originalOS;
      }
    });
  });
});
