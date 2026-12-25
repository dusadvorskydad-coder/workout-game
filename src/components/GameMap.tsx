// Mapa pro Android a iOS. Hlavní (webová) verze je v GameMap.web.tsx.
import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Circle, Marker, Polyline } from 'react-native-maps';
import { colors, alpha } from '../theme';
import AvatarView from './AvatarView';
import type { GameMapProps } from './GameMap.types';

export default function GameMap(props: GameMapProps) {
  const map = useRef<MapView>(null);

  useEffect(() => {
    if (!props.follow || !props.position) return;
    map.current?.animateCamera({
      center: { latitude: props.position.lat, longitude: props.position.lon },
      pitch: 50,
      heading: props.heading ?? 0,
      zoom: 16,
    });
  }, [props.follow, props.position, props.heading]);

  useEffect(() => {
    if (!props.flyTo) return;
    map.current?.animateCamera({ center: { latitude: props.flyTo.lat, longitude: props.flyTo.lon }, zoom: 16 });
  }, [props.flyTo?.key]);

  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      initialRegion={{
        latitude: props.initialCenter.lat,
        longitude: props.initialCenter.lon,
        latitudeDelta: 0.08,
        longitudeDelta: 0.12,
      }}
      onPanDrag={() => props.follow && props.onFollowChange(false)}
      scrollEnabled={!props.locked}
      zoomEnabled
      minZoomLevel={props.locked ? 15.3 : undefined}
      maxZoomLevel={props.locked ? 18.3 : undefined}
      rotateEnabled
      pitchEnabled={!props.locked}
      onPress={() => props.onSelect(null)}
    >
      {props.position && props.rangeM ? (
        <Circle center={{ latitude: props.position.lat, longitude: props.position.lon }} radius={props.rangeM} strokeColor={colors.accent} fillColor={alpha(colors.accent, 0.05)} lineDashPattern={[6, 6]} />
      ) : null}
      {props.hintLine && props.hintLine.length > 1 && (
        <Polyline coordinates={props.hintLine.map(([lon, lat]) => ({ latitude: lat, longitude: lon }))} strokeColor={colors.accent} strokeWidth={3} lineDashPattern={[6, 8]} />
      )}
      {props.routeLine && props.routeLine.length > 1 && (
        <Polyline coordinates={props.routeLine.map(([lon, lat]) => ({ latitude: lat, longitude: lon }))} strokeColor={colors.bg} strokeWidth={4} lineDashPattern={[6, 8]} />
      )}
      {props.track && props.track.length > 1 && (
        <Polyline coordinates={props.track.map(([lon, lat]) => ({ latitude: lat, longitude: lon }))} strokeColor="#ff6b2e" strokeWidth={5} />
      )}
      {props.position && (
        <Marker coordinate={{ latitude: props.position.lat, longitude: props.position.lon }} anchor={{ x: 0.5, y: 0.5 }}>
          <AvatarView avatar={props.avatar} size={44} ring={colors.accent} />
        </Marker>
      )}
      {props.spots.map((spot) => (
        <Marker
          key={spot.id}
          coordinate={{ latitude: spot.lat, longitude: spot.lon }}
          pinColor={props.visitedIds.has(spot.id) ? colors.gold : colors.accent}
          onPress={() => props.onSelect(spot.id)}
          tracksViewChanges={false}
        />
      ))}
    </MapView>
  );
}
