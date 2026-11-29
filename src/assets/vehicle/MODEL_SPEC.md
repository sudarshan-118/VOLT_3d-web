# VOLT Production Vehicle GLB Specification

Drop the production vehicle model as a single `.glb` file inside this folder:

```text
src/assets/vehicle/volt-ev.glb
```

`src/assets/vehicle/vehicleConfig.js` automatically detects any `.glb` placed in this directory and mounts it through `src/components/VOLTVehicle.jsx`.

## Required Model Characteristics

1. **Coordinate Orientation & Scale**
   - **Forward axis**: `+Z` (front bumper facing `+Z`, rear taillight facing `-Z`)
   - **Up axis**: `+Y` (`y = 0` at tire contact plane)
   - **Dimensions**: Approx. `4.80m` long × `1.98m` wide × `1.28m` tall (automatically normalized to `4.80m` length and grounded at `y = 0` by `VOLTVehicle.jsx`).

2. **Wheel Hierarchy (for Speed-Synced Rotation)**
   - Four separate wheel subtrees with centered rotational pivots at the axle centers:
     - `Wheel_FL` (Front Left)
     - `Wheel_FR` (Front Right)
     - `Wheel_RL` (Rear Left)
     - `Wheel_RR` (Rear Right)
   - Brake calipers should live outside the rotating wheel nodes so they remain stationary during wheel spin.

3. **Material Slots / Naming**
   - Separate material or mesh names so `VOLTVehicle.jsx` can automatically bind VOLT PBR finishes and Phase 3 feature lighting:
     - `paint` / `body` — Gunmetal graphite metallic clearcoat (`#364152`)
     - `glass` / `windshield` — Smoked dark glass with realistic reflections
     - `tire` — Matte charcoal rubber
     - `rim` — Brushed alloy / dark graphite spokes
     - `rotor` / `caliper` — Metallic brake rotor & anodized caliper
     - `headlight` / `drl` — Driven by Night Drive & `LIGHT / 01` state
     - `taillight` — Driven by Night Drive & `SIGNATURE / 06` state
     - `interior` — Dark charcoal cabin silhouette

4. **Performance Budget**
   - Target `40k–150k` triangles total
   - Draco or Meshopt compression enabled
   - Texture maps at `1024px–2048px` max
