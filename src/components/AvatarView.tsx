import { Image, Platform, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { avatarDataUri, avatarSvg } from '../lib/avatar';
import type { Avatar } from '../types';

export default function AvatarView({ avatar, size, ring }: { avatar: Avatar; size: number; ring?: string }) {
  if (avatar.photo) {
    const border = ring ? Math.max(2, Math.round(size / 18)) : 0;
    return (
      <Image
        source={{ uri: avatar.photo }}
        style={{ width: size, height: size, borderRadius: size / 2, borderWidth: border, borderColor: ring, backgroundColor: '#1d2724' }}
        accessibilityLabel="Avatar"
      />
    );
  }
  if (Platform.OS === 'web') {
    return (
      <Image
        source={{ uri: avatarDataUri(avatar, { ring }) }}
        style={{ width: size, height: size }}
        accessibilityLabel="Avatar"
      />
    );
  }
  return (
    <View style={{ width: size, height: size }} accessibilityLabel="Avatar">
      <SvgXml xml={avatarSvg(avatar, { ring })} width={size} height={size} />
    </View>
  );
}
