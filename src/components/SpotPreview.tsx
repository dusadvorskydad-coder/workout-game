// Náhled místa hřiště pro Android a iOS.
import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { colors } from '../theme';

export default function SpotPreview({ lat, lon }: { lat: number; lon: number }) {
  return (
    <MapView
      style={StyleSheet.absoluteFill}
      liteMode
      scrollEnabled={false}
      zoomEnabled={false}
      pitchEnabled={false}
      rotateEnabled={false}
      initialRegion={{ latitude: lat, longitude: lon, latitudeDelta: 0.003, longitudeDelta: 0.003 }}
    >
      <Marker coordinate={{ latitude: lat, longitude: lon }} pinColor={colors.accent} />
    </MapView>
  );
}
