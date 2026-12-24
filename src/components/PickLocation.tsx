// Výběr místa pro Android a iOS (satelitní mapa se zaměřovačem).
import { StyleSheet, View } from 'react-native';
import MapView from 'react-native-maps';
import { colors } from '../theme';
import type { PickLocationProps } from './PickLocation.types';

export default function PickLocation({ initial, onChange, height }: PickLocationProps) {
  return (
    <View style={{ height, borderRadius: 16, overflow: 'hidden' }}>
      <MapView
        style={StyleSheet.absoluteFill}
        mapType="satellite"
        initialRegion={{ latitude: initial.lat, longitude: initial.lon, latitudeDelta: 0.002, longitudeDelta: 0.002 }}
        onRegionChangeComplete={(r) => onChange({ lat: r.latitude, lon: r.longitude })}
      />
      <View pointerEvents="none" style={{ position: 'absolute', left: '50%', top: '50%', width: 30, height: 30, marginLeft: -15, marginTop: -15, borderRadius: 15, borderWidth: 3, borderColor: colors.accent }} />
    </View>
  );
}
