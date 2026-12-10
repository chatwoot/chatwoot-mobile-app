import { Alert, Linking, Platform } from 'react-native';
import {
  pick,
  types as documentPickerTypes,
  errorCodes as documentPickerErrorCodes,
  isErrorWithCode,
  type DocumentPickerResponse,
} from '@react-native-documents/picker';
import { Asset, launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { PERMISSIONS, request, RESULTS } from 'react-native-permissions';

import { MAXIMUM_FILE_UPLOAD_SIZE } from '@/constants';
import { findFileSize } from '@/utils/fileUtils';

const showPermissionDeniedAlert = (message: string) => {
  Alert.alert(
    'Permission Denied',
    message,
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Open Settings', onPress: () => Linking.openSettings() },
    ],
    { cancelable: false },
  );
};

export const pickLibraryAssets = async (): Promise<Asset[]> => {
  const pickedAssets = await launchImageLibrary({
    quality: 1,
    selectionLimit: 4,
    mediaType: 'mixed',
    presentationStyle: 'formSheet',
  });
  if (pickedAssets.didCancel) return [];
  if (pickedAssets.errorCode) {
    showPermissionDeniedAlert(
      pickedAssets.errorMessage ||
        'The permission to access the photo library has been denied and cannot be requested again. Please enable it in your device settings if you wish to access photos from your library.',
    );
    return [];
  }
  return pickedAssets.assets ?? [];
};

export const captureCameraAssets = async (): Promise<Asset[]> => {
  const result = await request(
    Platform.OS === 'ios' ? PERMISSIONS.IOS.CAMERA : PERMISSIONS.ANDROID.CAMERA,
  );
  if (RESULTS.BLOCKED === result) {
    showPermissionDeniedAlert(
      'The permission to access the camera has been denied and cannot be requested again. Please enable it in your device settings if you wish to use the camera feature.',
    );
  }
  if (RESULTS.GRANTED !== result) return [];
  const imageResult = await launchCamera({ presentationStyle: 'formSheet', mediaType: 'mixed' });
  if (imageResult.didCancel || imageResult.errorCode) return [];
  return imageResult.assets ?? [];
};

const toAsset = (document: DocumentPickerResponse): Asset => ({
  fileName: document.name || '',
  fileSize: document.size || 0,
  type: document.type || '',
  uri: document.uri || '',
});

export const pickDocumentAssets = async (): Promise<Asset[]> => {
  try {
    const result = await pick({
      type: [
        documentPickerTypes.allFiles,
        documentPickerTypes.images,
        documentPickerTypes.plainText,
        documentPickerTypes.audio,
        documentPickerTypes.pdf,
        documentPickerTypes.zip,
        documentPickerTypes.csv,
        documentPickerTypes.doc,
        documentPickerTypes.docx,
        documentPickerTypes.ppt,
        documentPickerTypes.pptx,
        documentPickerTypes.xls,
        documentPickerTypes.xlsx,
      ],
      presentationStyle: 'formSheet',
    });
    return result.map(toAsset);
  } catch (err) {
    if (isErrorWithCode(err) && err.code === documentPickerErrorCodes.OPERATION_CANCELED) {
      return [];
    }
    throw err;
  }
};

export const isWithinUploadLimit = ({ fileSize }: Asset) =>
  fileSize !== undefined && findFileSize(fileSize) <= MAXIMUM_FILE_UPLOAD_SIZE;
