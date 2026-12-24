import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Nechá vybrat (nebo vyfotit) fotku a zmenší ji na max. 1280 px. Vrací URI, nebo null. */
export async function pickPhoto(camera: boolean): Promise<string | null> {
  if (camera) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Bez přístupu k fotoaparátu to nepůjde.');
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
  const res = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (res.canceled || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  const ctx = ImageManipulator.manipulate(asset.uri);
  if ((asset.width ?? 0) > 1280 || (asset.height ?? 0) > 1280) {
    ctx.resize((asset.width ?? 0) >= (asset.height ?? 0) ? { width: 1280 } : { height: 1280 });
  }
  const image = await ctx.renderAsync();
  const saved = await image.saveAsync({ compress: 0.75, format: SaveFormat.JPEG });
  return saved.uri;
}
