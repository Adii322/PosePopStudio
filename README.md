# PosePop Studio v2 — Phase 1 UI/UX Update

This archive is an incremental UI/UX update to the existing PosePop Studio project. It keeps React Native, Expo, the native Swift AR module, the app identity, and the existing camera/capture handlers. It does not implement the later music/video editor or replace the photo-processing pipeline.

## Phase 1 changes

- Added a small design-token file at `src/theme/tokens.ts` for shared colors, spacing, and corner-radius foundations.
- Added the reusable `StudioIconButton` component at `src/components/StudioIconButton.tsx`.
- Reworked the camera header, flash/camera-switch controls, Photo/Photo Strip selector, frame-count control, viewfinder status/timer chips, gallery/pose actions, shutter presentation, and horizontal Studio Tools panel.
- Replaced navigation, camera, Face FX, filter, and common action glyphs with the installed `lucide-react-native` icon system. Actual sticker artwork/emoji remains in the sticker picker intentionally because those are user-selectable creative stickers, not navigation icons.
- Improved common page titles, section actions, selected states, card surfaces, spacing, and button hierarchy across Templates, Pose Lab, Album, Result, and AR status pages.
- Kept the original `package.json` and `package-lock.json` dependency versions exactly as supplied; no new npm dependency was added.
- Added the `index.ts` entry point required by the existing `package.json` (`main: "index.ts"`). If your local project already has a customized `index.ts`, compare it and preserve any project-specific registration code.

## What Phase 1 intentionally does not change

- Camera permissions, `CameraView`, capture logic, zoom values, flash behavior, countdown timing, photo selection, save/share handlers, local history storage, Core Image export calls, ARKit/SceneKit Swift source, Bundle ID, and Codemagic workflow are retained.
- It does not add live face landmarks, new AR filters, a template-layer engine, music playback, timeline editing, video rendering, or 4K export. Those belong to later phases and will be implemented separately.
- The visual redesign is source-level; the project has not yet been launched on your physical iPhone in this environment.

## Install on Windows

Project folder used in the guide:

```text
C:\laragon\Iphone\PosePopStudio
```

1. Stop Metro/Expo with `Ctrl+C` and make a backup of the project.
2. Extract this ZIP and copy its contents into your existing project folder, allowing `App.tsx` and the new `src/` files to be added/replaced. Keep your existing Bundle ID in `app.json` and keep any custom `index.ts` setup you already use.
3. The archive includes the matching `package.json` and `package-lock.json` you supplied. Their direct dependencies and devDependencies match exactly. From the project root, run:

```bash
npm ci
```

4. Check the Expo dependency alignment:

```bash
npx expo install --check
npx expo-doctor
```

5. Start the app:

```bash
npx expo start --clear
```

The `lucide-react-native` and `react-native-svg` packages are already in the supplied package files; do not install a second icon library.

## Validation status

- TypeScript/JSX syntax parsing: passed for the modified `App.tsx`.
- Style-reference audit: passed (all referenced `styles.*` keys exist).
- Duplicate style-key audit: passed.
- `package.json` / `package-lock.json` direct dependency match: passed.
- Static `require()` asset paths: passed.
- Full `npm ci`, `expo-doctor`, Xcode build, and on-device UI verification: not completed in the packaging environment. The registry install attempt timed out, so these must be run in your Windows project after extracting the update.

A pastel-blue photo-booth camera app built with React Native + Expo. The source remains an incremental update for the existing Expo project.

## Features in this source

### Camera and photo booth
- Front/back camera, flash, zoom and countdown timer.
- Single photo or a 2–6 photo booth strip.
- 8 frame templates, caption, frame numbers and sticker decorations.
- Import multiple photos from iPhone Photos.
- Save to Photos, share result, and keep a local in-app album.

### Pose Lab
- 6 built-in translucent pose guides.
- Solo and mirrored Duo guide modes.
- Opacity presets.
- Upload a full-body pose photo.
- On an iOS native build, Apple Vision estimates 3D body joint positions and the app turns them into a rotatable/zoomable SceneKit mannequin.
- Live AR body tracking draws a skeleton over the camera feed on supported iPhones.

### Face FX
- Live AR face tracking with 3D accessories: glasses, sunglasses, bunny, cat, bear, crown, cap, rainbow and heart.
- AR capture saved into Photos.
- Face tracking runs on device using ARKit. No face frames are uploaded by this local module.

### Photo filters
- Original, Cream Glow, Blush, Dream, Film 90s, Chrome, Noir, Soft Fade and Vivid.
- Core Image applies the selected effect and strength when exporting the final strip. The camera view uses a lightweight tint preview; this is not a full real-time video LUT preview.

## Important capability boundaries

1. **Expo Go is for the standard Expo camera / picker / strip workflow only.** The local Swift module in `modules/posepop-ar` is not bundled into Expo Go. To use live face effects, live body tracking, the rotatable SceneKit mannequin, image-to-3D pose estimation and Core Image native export, build and install the custom iOS app through Codemagic + Sideloadly.
2. A single photo is not converted to a photorealistic 3D body mesh. Apple Vision estimates up to 17 body-joint positions in 3D; PosePop renders those joints as a mannequin/skeleton. Occluded limbs or cropped body parts reduce detection quality.
3. Live Face FX uses ARKit face anchors with simple SceneKit 3D accessories. It is a native AR effect foundation, not a complete TikTok effect engine with facial segmentation, beauty retouch, particle simulation or a downloadable effect marketplace.
4. Core Image effects are rendered on the final photo/strip export. Filter intensity controls the export effect amount. The live camera preview currently uses a simple tint layer.
5. This module is iOS-only. Android keeps standard Expo camera, templates, filters/export fallback, gallery and strip features; Face AR / native 3D are unavailable there until an Android-native implementation is added.
6. The app stores a local album index with AsyncStorage. It does not upload photos. Back up important results to Photos.

## Install into the existing Windows project

Assumed project folder:

```text
C:\laragon\Iphone\PosePopStudio
```

1. Close Metro/Expo in the terminal (`Ctrl+C`).
2. Make a backup of your current `App.tsx` and `app.json`.
3. Extract this archive. Copy/merge these items into the **root** of your existing `PosePopStudio` folder:
   - `App.tsx` (replace the old one)
   - `app.json` (replace or merge; keep your own bundle identifier if you already use another)
   - `codemagic.yaml`
   - `modules/posepop-ar/` (copy the full folder)
   - `assets/icon.png`, `assets/poses/`, and `assets/preview-ui.png`
4. In `app.json`, change `ios.bundleIdentifier` and `android.package` to identifiers unique to you if needed. Keep the camera and photo permission descriptions.
5. Install the Expo SDK 58-compatible dependencies from the project root:

```bash
npx expo install expo-camera expo-image-picker expo-media-library expo-file-system expo-sharing @react-native-async-storage/async-storage
npm install react-native-view-shot
```

6. Synchronize/verify dependencies:

```bash
npx expo install --fix
npx expo-doctor
```

7. Run the ordinary camera/strip workflow in Expo Go:

```bash
npx expo start --clear
```

If Expo Go reports that a native module is missing, that is expected for `PosePopAR`. Expo Go cannot load custom local Swift modules.

## Build the full iOS version from Windows using Codemagic

You do not run `expo prebuild` on Windows. Codemagic runs it on macOS.

1. Commit and push the project (including `modules/posepop-ar/` and `codemagic.yaml`) to GitHub.
2. Add the repository to Codemagic and select the workflow `posepop-ios-unsigned`.
3. Start the build with a macOS builder that supports the required Xcode version. SDK 58's current reference targets Xcode 26.4+ and Node 22.13.x; the included workflow uses `xcode: latest` and Node 22.13.1.
4. Download `PosePopStudio-unsigned.ipa` from build artifacts.
5. Connect your iPhone to Windows and sign/install the IPA with Sideloadly using your Apple ID.
6. Enable Developer Mode and trust the developer profile if iOS asks.

Unsigned build is only the compilation stage. Sideloadly performs device signing with your free Apple ID. A free Personal Team signing has a short expiry (typically 7 days), so re-sign/reinstall before expiry. It is for personal testing, not public distribution.

## Device requirements

- iOS 17 or later is required for the Vision 3D photo-pose estimation path.
- Face FX requires a compatible ARKit/TrueDepth device. On iPhone models without a TrueDepth front camera, the face effects may report unsupported.
- Body AR requires `ARBodyTrackingConfiguration.isSupported` on the device.
- Test using a physical iPhone, not only an iOS simulator.

## Privacy and local storage

- Camera, photo selection, AR face tracking and body tracking operate locally on device.
- The Face AR and Body AR modules do not transmit video or face/body landmarks to a server.
- The local album index is stored with AsyncStorage. AsyncStorage is not encrypted; avoid storing passwords or other secrets.
- Photos are saved only when the user taps Save / Capture.

## Source structure

```text
PosePopStudio/
├── App.tsx
├── app.json
├── codemagic.yaml
├── assets/
│   ├── icon.png
│   └── poses/
└── modules/
    └── posepop-ar/
        ├── expo-module.config.json
        ├── src/index.ts
        └── ios/*.swift
```

## Reference docs

- Expo SDK 58: https://docs.expo.dev/versions/v58.0.0/
- Expo local modules: https://docs.expo.dev/more/create-expo-module/
- Expo Camera: https://docs.expo.dev/versions/latest/sdk/camera/
- Apple Vision 3D body pose: https://developer.apple.com/documentation/vision/identifying-3d-human-body-poses-in-images
- Apple ARKit face tracking: https://developer.apple.com/documentation/arkit/arfaceanchor
