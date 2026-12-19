import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

const SIZE = 256;

/** The picker and the resizer leave plain copies in the app's cache. They are deleted at once. */
function forget(uri: string) {
  if (Platform.OS === 'web') return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Android clears the cache by itself later.
  }
}

async function shrink(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  try {
    const image = await ImageManipulator.manipulate(asset.uri).resize({ width: SIZE, height: SIZE }).renderAsync();
    const small = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
    forget(small.uri);
    if (!small.base64) throw new Error('This picture couldn’t be read. Try another one.');
    return small.base64;
  } finally {
    forget(asset.uri);
  }
}

/**
 * Lets the parent pick one picture with the phone's own picker, so the app never sees their gallery.
 * Returns a small square JPEG without the place or time it was taken, or null when they changed their mind.
 */
export async function pickPhoto(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
  return result.canceled || !result.assets.length ? null : shrink(result.assets[0]);
}
