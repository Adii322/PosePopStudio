# PosePop AR local Expo module

This iOS-only local Expo module provides the native AR and Vision building blocks used by PosePop Studio.

## Native views and methods

- `FaceARView`: front-camera ARKit face tracking with two effect pipelines:
  - `effectMode="2d"`: transparent 2D sticker textures attached to the face anchor and placed/scaled from left/right eye transforms.
  - `effectMode="3d"`: SceneKit accessories attached to the face anchor.
  - Props: `effect`, `effectMode`, `intensity` (0...1), `isActive`.
  - Event: `onStatusChanged` (`starting`, `tracking`, `face-lost`, `unsupported`, `interrupted`, `paused`, `error`).
  - View method: `capture()` returns a local JPEG URI from the AR camera scene.
- `BodyARView`: ARKit body tracking with a live skeleton overlay.
- `Pose3DView`: rotatable and zoomable SceneKit mannequin built from 3D joint coordinates.
- `analyzePoseImage`: Apple Vision 3D body-pose estimation from a full-body photo. It returns joint landmarks, not a photorealistic 3D scan/mesh.
- `applyPhotoFilter`: Core Image filter rendering for the final image/strip export.

## Face filter catalogue

### 2D face-anchor sticker textures
`heart-glasses`, `pink-glasses`, `cat-whiskers`, `cat-nose`, `soft-mustache`, `soft-blush`, `flower-crown`, `bow-ribbon`, `sparkle-freckles`, `face-contour`, `floating-hearts`.

Most are raster textures drawn locally with Core Graphics and attached to an ARKit face anchor. Their placement uses the face anchor's left/right eye transforms as a proportional reference and is rotated with the eye line. `face-contour` instead uses `ARSCNFaceGeometry` and updates from ARKit face mesh vertices every frame, so the contour follows face shape and expression. These filters do not include a separate beauty/skin segmentation engine or a general purpose semantic landmark classifier.

### 3D SceneKit accessories
`glasses`, `sunglasses`, `bunny`, `cat`, `bear`, `crown`, `hat`, `rainbow`, `heart`.

Accessories are built from SceneKit geometry and attached to the ARKit face anchor. Scale is adapted using the distance between the eye transforms.

## Autolinking and build

The module is a local Expo module under the project's `modules/` directory. It must contain both:

- `package.json`
- `expo-module.config.json`

The root project's `package.json` sets `expo.autolinking.nativeModulesDir` to `./modules`. Expo Autolinking searches the local modules directory and includes the module during native build.

This module requires a custom iOS native build. It is not included in Expo Go. On Android, the JS app uses its non-AR fallback; this Swift module is Apple-only.

## Device and privacy notes

- Face FX requires an iPhone/iPad with compatible ARKit face tracking and TrueDepth hardware. Simulator/Expo Go is not an equivalent test.
- Face landmarks and camera images are processed locally by ARKit/SceneKit; this module does not upload camera frames.
- `capture()` snapshots the native AR scene and returns a temporary local JPEG. The app saves it to Photos only after the user taps Capture.
- 2D sticker geometry/placement is a lightweight baseline, not a complete TikTok-like segmentation/beautification pipeline.
