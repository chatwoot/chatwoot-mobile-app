import { expandTabs } from './expandTabs';

export const findFileSize = (bytes: number) => {
  if (bytes === 0) {
    return 0;
  }
  return bytes / (1024 * 1024);
};

export const getDisplayFileName = (fileName: string) => {
  try {
    return expandTabs(decodeURIComponent(fileName));
  } catch {
    return expandTabs(fileName);
  }
};

export const formatFileSize = (bytes: number) => {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
