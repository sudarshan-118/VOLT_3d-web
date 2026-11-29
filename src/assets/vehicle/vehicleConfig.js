/**
 * Production 3D Vehicle Asset Slot & Node/Material Mapping Configuration.
 *
 * Drop any production `.glb` file into `src/assets/vehicle/` (for example:
 * `src/assets/vehicle/volt-ev.glb`) and Vite will automatically resolve and load it
 * inside `VOLTVehicle.jsx`. When no `.glb` is present locally, the pipeline cleanly
 * falls back to the existing procedural VOLT vehicle without 404 or Suspense errors.
 */
const discoveredGlbs = import.meta.glob('./*.glb', {
  eager: true,
  query: '?url',
  import: 'default',
});

const discoveredUrls = Object.values(discoveredGlbs);

export const VEHICLE_ASSET_CONFIG = {
  // Automatically uses the first `.glb` found in `src/assets/vehicle/`, or null if none exists
  glbUrl: discoveredUrls.length > 0 ? discoveredUrls[0] : null,
  hasProductionModel: discoveredUrls.length > 0,

  // Expected canonical target dimensions in meters (+Z forward, Y-up, floor at y = 0)
  targetDimensions: {
    length: 4.8,
    tireRadius: 0.365,
  },

  // Explicit node names if known; otherwise VOLTVehicle uses smart pattern matching
  wheelNodeNames: {
    frontLeft: ['Wheel_FL', 'wheel_fl', 'FrontLeftWheel', 'FL_Wheel'],
    frontRight: ['Wheel_FR', 'wheel_fr', 'FrontRightWheel', 'FR_Wheel'],
    rearLeft: ['Wheel_RL', 'wheel_rl', 'RearLeftWheel', 'RL_Wheel'],
    rearRight: ['Wheel_RR', 'wheel_rr', 'RearRightWheel', 'RR_Wheel'],
  },

  // Material classification keywords for automatic VOLT look-dev harmonization
  materialMatchers: {
    paint: /paint|body|carpaint|chassis|fender|door|hood|roof/i,
    glass: /glass|window|windshield|canopy|visor/i,
    tire: /tire|tyre|rubber/i,
    rim: /rim|alloy|wheel_metal|spoke/i,
    brakeDisc: /disc|rotor/i,
    caliper: /caliper|brake_pad/i,
    headlight: /headlight|head_light|drl|front_light|projector/i,
    taillight: /taillight|tail_light|rear_light|brake_light/i,
    interior: /interior|cabin|seat|dash|console|steering|leather/i,
    trim: /carbon|trim|grille|diffuser|splitter|skirt|plastic/i,
  },
};
