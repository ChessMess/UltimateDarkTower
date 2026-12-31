/** A location's piece of the official app's board map. */
export type BoardMapPiece = {
  /** The piece's picture, by file name, e.g. `'azkols-bane'`. */
  id: string;
  /** Its place on the map: left, top, width and height, as fractions of the map's side. */
  box: readonly [left: number, top: number, width: number, height: number];
};

/**
 * The official app's board map, cut into the 60 locations, by location name.
 *
 * The map has north at the top. The printed board, which `BOARD_SPOTS` and `BOARD_IMAGE_INFO`
 * describe, is the same layout turned clockwise by `BOARD_IMAGE_INFO.northHeadingDegrees`: turn a
 * spot back by that much about the centre and it falls on its location's piece.
 */
export const BOARD_MAP_PIECES: Readonly<Record<string, BoardMapPiece>> = {
  'Broken Lands': { id: 'broken-lands', box: [0.1961, 0.1959, 0.1391, 0.1219] },
  Dayside: { id: 'dayside', box: [0.4738, 0.0305, 0.0922, 0.1446] },
  "Egan's End": { id: 'egans-end', box: [0.6294, 0.0575, 0.1775, 0.1523] },
  Fivepint: { id: 'fivepint', box: [0.3914, 0.0313, 0.0897, 0.1032] },
  'Green Bridge': { id: 'green-bridge', box: [0.3963, 0.1235, 0.1245, 0.1105] },
  'Lodestone Mountains': { id: 'lodestone-mountains', box: [0.1526, 0.1015, 0.1501, 0.1215] },
  'Lower Ice Fangs': { id: 'lower-ice-fangs', box: [0.5204, 0.1501, 0.1427, 0.1446] },
  'Muted Forest': { id: 'muted-forest', box: [0.3202, 0.213, 0.119, 0.1633] },
  'Peaks of the Djinn': { id: 'peaks-of-the-djinn', box: [0.6018, 0.2362, 0.1222, 0.1124] },
  'Pearl of the North': { id: 'pearl-of-the-north', box: [0.2516, 0.0415, 0.1523, 0.0996] },
  'Radiant Mountains': { id: 'radiant-mountains', box: [0.2699, 0.1092, 0.1471, 0.1449] },
  Rimeweald: { id: 'rimeweald', box: [0.607, 0.1269, 0.1406, 0.1321] },
  'The Tundra': { id: 'the-tundra', box: [0.5597, 0.0351, 0.0966, 0.1274] },
  'Tower Scar Desert': { id: 'tower-scar-desert', box: [0.3789, 0.3048, 0.2182, 0.0999] },
  'Upper Ice Fangs': { id: 'upper-ice-fangs', box: [0.4317, 0.1964, 0.2236, 0.1907] },
  'Big Sister': { id: 'big-sister', box: [0.629, 0.5384, 0.1453, 0.1461] },
  'Bleak Wastes': { id: 'bleak-wastes', box: [0.5959, 0.3441, 0.1076, 0.1285] },
  'Copper Grove': { id: 'copper-grove', box: [0.8314, 0.2325, 0.1197, 0.1501] },
  'Dragontooth Lake': { id: 'dragontooth-lake', box: [0.6877, 0.3069, 0.1007, 0.172] },
  Duwani: { id: 'duwani', box: [0.8708, 0.4415, 0.0988, 0.168] },
  'Forest of Shades': { id: 'forest-of-shades', box: [0.5954, 0.4456, 0.116, 0.1651] },
  'Greater Tombstones': { id: 'greater-tombstones', box: [0.7067, 0.4396, 0.1493, 0.1636] },
  'Inner Kinghills': { id: 'inner-kinghills', box: [0.707, 0.2382, 0.1567, 0.161] },
  'Jewel Hills': { id: 'jewel-hills', box: [0.849, 0.369, 0.1168, 0.0904] },
  'Lake of Songs': { id: 'lake-of-songs', box: [0.875, 0.5503, 0.0824, 0.1731] },
  'Lesser Tombstones': { id: 'lesser-tombstones', box: [0.7253, 0.5852, 0.1713, 0.1171] },
  'Outer Kinghills': { id: 'outer-kinghills', box: [0.7551, 0.1532, 0.1288, 0.1204] },
  'The Decaying Wilds': { id: 'the-decaying-wilds', box: [0.7813, 0.3557, 0.0736, 0.119] },
  'Three Rivers': { id: 'three-rivers', box: [0.7886, 0.6603, 0.1248, 0.1464] },
  "Utar's Barrows": { id: 'utars-barrows', box: [0.809, 0.4417, 0.0897, 0.1486] },
  Anza: { id: 'anza', box: [0.0314, 0.5264, 0.1395, 0.1559] },
  Arkartus: { id: 'arkartus', box: [0.0306, 0.369, 0.1431, 0.1222] },
  'Ash Hills': { id: 'ash-hills', box: [0.2678, 0.3196, 0.1146, 0.1347] },
  Cloudhold: { id: 'cloudhold', box: [0.1795, 0.2798, 0.1105, 0.1105] },
  Delmsmire: { id: 'delmsmire', box: [0.0483, 0.2954, 0.1303, 0.1021] },
  'Hissing Groves': { id: 'hissing-groves', box: [0.2181, 0.3835, 0.1208, 0.1647] },
  'Idran Forest': { id: 'idran-forest', box: [0.1648, 0.5932, 0.1449, 0.1087] },
  'Lonelight Hills': { id: 'lonelight-hills', box: [0.2424, 0.5142, 0.1384, 0.1387] },
  'Lost Lands': { id: 'lost-lands', box: [0.0845, 0.6938, 0.1179, 0.1124] },
  'Plains of Plovo': { id: 'plains-of-plovo', box: [0.0773, 0.1946, 0.1321, 0.1497] },
  'Plains of Woldra': { id: 'plains-of-woldra', box: [0.0678, 0.632, 0.1724, 0.0959] },
  'The Empty Glade': { id: 'the-empty-glade', box: [0.151, 0.369, 0.0725, 0.1548] },
  'The Grass Sea': { id: 'the-grass-sea', box: [0.3183, 0.4003, 0.0867, 0.2013] },
  'Weeping Waters': { id: 'weeping-waters', box: [0.1344, 0.5149, 0.1237, 0.0915] },
  Yellowpike: { id: 'yellowpike', box: [0.0296, 0.4662, 0.1281, 0.0864] },
  Archmont: { id: 'archmont', box: [0.46, 0.7696, 0.1069, 0.1482] },
  "Azkol's Bane": { id: 'azkols-bane', box: [0.3366, 0.7675, 0.1556, 0.1358] },
  'Bone Hills': { id: 'bone-hills', box: [0.3288, 0.8929, 0.1501, 0.0761] },
  'Howling Desert': { id: 'howling-desert', box: [0.2792, 0.6557, 0.119, 0.1523] },
  Irontops: { id: 'irontops', box: [0.3579, 0.5952, 0.1336, 0.1138] },
  'Little Sister': { id: 'little-sister', box: [0.5322, 0.754, 0.1336, 0.1029] },
  'Middle Sister': { id: 'middle-sister', box: [0.6519, 0.6925, 0.1504, 0.1501] },
  'Mountains of the Watchers': {
    id: 'mountains-of-the-watchers',
    box: [0.1857, 0.706, 0.1149, 0.1431],
  },
  'Pine Barrens': { id: 'pine-barrens', box: [0.7101, 0.7696, 0.1376, 0.1299] },
  'Sands of Madness': { id: 'sands-of-madness', box: [0.485, 0.6493, 0.1936, 0.142] },
  'Southern Wastes': { id: 'southern-wastes', box: [0.4759, 0.8443, 0.1684, 0.1255] },
  'The Cloister': { id: 'the-cloister', box: [0.3799, 0.6914, 0.1259, 0.1307] },
  'The Emerald Expanse': { id: 'the-emerald-expanse', box: [0.1528, 0.7913, 0.261, 0.1468] },
  'The Throne': { id: 'the-throne', box: [0.4742, 0.5961, 0.1618, 0.1325] },
  "Ulamel's Hollow": { id: 'ulamels-hollow', box: [0.6233, 0.8345, 0.123, 0.1131] },
};
