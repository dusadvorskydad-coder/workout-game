// Vlastní "herní" vzhled mapy nad bezplatnými vektorovými dlaždicemi OpenFreeMap
// (data OpenStreetMap, schéma OpenMapTiles). Bez API klíče a bez poplatků.

import type { StyleSpecification } from 'maplibre-gl';

const C = {
  land: '#a9d99b',
  residential: '#b9e0aa',
  park: '#86cc7b',
  wood: '#74bf6c',
  farmland: '#c3e3a6',
  sand: '#e8e0b0',
  water: '#5ec6e8',
  waterLine: '#4ab3d8',
  road: '#f7f4e8',
  roadCasing: '#c9c0a2',
  major: '#ffe7a3',
  majorCasing: '#d6b763',
  path: '#efe6c6',
  rail: '#9aa39a',
  building: '#d4cdb8',
  label: '#1f3a24',
  halo: '#f4fbef',
};

const F = ['Noto Sans Regular'];
const FB = ['Noto Sans Bold'];

export const gameStyle: StyleSpecification = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
  },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': C.land } },
    {
      id: 'landcover',
      type: 'fill',
      source: 'omt',
      'source-layer': 'landcover',
      paint: {
        'fill-color': [
          'match', ['get', 'class'],
          'wood', C.wood, 'forest', C.wood,
          'grass', C.park, 'farmland', C.farmland,
          'sand', C.sand, C.park,
        ],
        'fill-opacity': 0.8,
      },
    },
    {
      id: 'landuse',
      type: 'fill',
      source: 'omt',
      'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['residential', 'suburb', 'neighbourhood', 'commercial', 'industrial', 'retail']]],
      paint: { 'fill-color': C.residential, 'fill-opacity': 0.9 },
    },
    {
      id: 'park',
      type: 'fill',
      source: 'omt',
      'source-layer': 'park',
      paint: { 'fill-color': C.park, 'fill-opacity': 0.9 },
    },
    {
      id: 'water',
      type: 'fill',
      source: 'omt',
      'source-layer': 'water',
      paint: { 'fill-color': C.water },
    },
    {
      id: 'waterway',
      type: 'line',
      source: 'omt',
      'source-layer': 'waterway',
      paint: { 'line-color': C.waterLine, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 16, 4] },
    },
    {
      id: 'path',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      minzoom: 14,
      filter: ['in', ['get', 'class'], ['literal', ['path', 'track']]],
      paint: {
        'line-color': C.path,
        'line-width': ['interpolate', ['linear'], ['zoom'], 14, 1, 18, 3],
        'line-dasharray': [2, 1],
      },
    },
    {
      id: 'road-casing',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], C.majorCasing, C.roadCasing],
        'line-width': [
          'interpolate', ['exponential', 1.5], ['zoom'],
          8, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 2, 0.5],
          18, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 30, ['service'], 10, 20],
        ],
      },
    },
    {
      id: 'road',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], C.major, C.road],
        'line-width': [
          'interpolate', ['exponential', 1.5], ['zoom'],
          8, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 1.2, 0.2],
          18, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 26, ['service'], 7, 16],
        ],
      },
    },
    {
      id: 'rail',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      filter: ['==', ['get', 'class'], 'rail'],
      paint: { 'line-color': C.rail, 'line-width': 1.5, 'line-dasharray': [3, 2] },
    },
    {
      id: 'building',
      type: 'fill-extrusion',
      source: 'omt',
      'source-layer': 'building',
      minzoom: 15,
      paint: {
        'fill-extrusion-color': C.building,
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.75,
      },
    },
    {
      id: 'road-label',
      type: 'symbol',
      source: 'omt',
      'source-layer': 'transportation_name',
      minzoom: 15,
      layout: {
        'symbol-placement': 'line',
        'text-field': ['get', 'name'],
        'text-font': F,
        'text-size': 12,
      },
      paint: { 'text-color': '#5b5a4a', 'text-halo-color': C.halo, 'text-halo-width': 1.5 },
    },
    {
      id: 'place-label',
      type: 'symbol',
      source: 'omt',
      'source-layer': 'place',
      filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'village', 'suburb', 'quarter']]],
      layout: {
        'text-field': ['get', 'name'],
        'text-font': FB,
        'text-size': ['match', ['get', 'class'], 'city', 18, 'town', 15, 12],
        'text-max-width': 8,
      },
      paint: { 'text-color': C.label, 'text-halo-color': C.halo, 'text-halo-width': 2 },
    },
  ],
};
