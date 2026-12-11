// Approximate geographic positions (WGS84 lat, lng) for the simulated assets, placed on the
// real geography of Dar es Salaam and the Coast Region: river works inland to the west, trunk
// mains following the main road corridors, reservoirs on high ground and districts on their
// actual neighbourhoods. Positions are indicative only, not surveyed asset locations.

export const GEO_CENTER = [-6.78, 39.12];
export const GEO_ZOOM = 10;

export const GEO = {
  // treatment works & sources
  'WTP-RC': [-6.578, 38.85],
  'WTP-RJ': [-6.712, 38.742],
  'WTP-MT': [-6.874, 39.268],
  'WTP-KB': [-6.987, 39.52],
  // pumping stations
  'PS-RC': [-6.586, 38.866],
  'PS-RJ': [-6.718, 38.758],
  'PS-KM': [-6.776, 39.136],
  'PS-MT': [-6.866, 39.259],
  'PS-KB': [-6.972, 39.502],
  // reservoirs & tanks
  'R-UNI': [-6.776, 39.206],
  'R-KIM': [-6.788, 39.122],
  'R-MBZ': [-6.716, 39.152],
  'R-MTN': [-6.855, 39.247],
  'R-KGB': [-6.878, 39.352],
  // district metered areas
  'Z-KIN': [-6.752, 39.248],
  'Z-ILA': [-6.818, 39.276],
  'Z-UBG': [-6.803, 39.178],
  'Z-MBZ': [-6.662, 39.19],
  'Z-TEM': [-6.888, 39.224],
  'Z-KGB': [-6.846, 39.322],
};

// Pipeline routes. Trunk mains follow the Bagamoyo Road and Morogoro Road corridors.
export const GEO_PATHS = {
  'PL-01': [GEO['PS-RC'], [-6.604, 38.95], [-6.636, 39.04], [-6.69, 39.12], [-6.742, 39.178], GEO['R-UNI']],
  'PL-02': [GEO['PS-RJ'], [-6.738, 38.85], [-6.758, 38.95], [-6.772, 39.04], GEO['R-KIM']],
  'PL-03': [GEO['PS-KM'], [-6.752, 39.142], GEO['R-MBZ']],
  'PL-04': [GEO['PS-MT'], [-6.86, 39.253], GEO['R-MTN']],
  'PL-05': [GEO['PS-KB'], [-6.94, 39.45], [-6.905, 39.395], GEO['R-KGB']],
  'PL-06': [GEO['R-UNI'], [-6.764, 39.228], GEO['Z-KIN']],
  'PL-07': [GEO['R-UNI'], [-6.8, 39.244], GEO['Z-ILA']],
  'PL-08': [GEO['R-KIM'], [-6.797, 39.152], GEO['Z-UBG']],
  'PL-09': [GEO['R-MBZ'], [-6.69, 39.168], GEO['Z-MBZ']],
  'PL-10': [GEO['R-MTN'], [-6.873, 39.236], GEO['Z-TEM']],
  'PL-11': [GEO['R-KGB'], [-6.862, 39.338], GEO['Z-KGB']],
  'PL-12': [GEO['R-KIM'], GEO['PS-KM']],
};

// Keyless tile services. Each basemap may add a transparent reference layer with place names.
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';
export const BASEMAPS = {
  canvas: {
    label: 'Canvas',
    url: `${ESRI}/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`,
    overlay: `${ESRI}/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}`,
    lightUrl: `${ESRI}/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`,
    lightOverlay: `${ESRI}/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}`,
    maxZoom: 16,
    attribution: 'Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
  },
  streets: {
    label: 'Streets',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
  satellite: {
    label: 'Satellite',
    url: `${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`,
    overlay: `${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`,
    maxZoom: 18,
    attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics',
  },
};
