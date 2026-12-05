import ExpoModulesCore
import ARKit
import SceneKit
import UIKit
import simd

/// Live face camera with two effect pipelines:
/// - 2D: transparent sticker textures positioned from ARFaceAnchor eye landmarks.
/// - 3D: SceneKit accessories attached to the ARKit face anchor.
public final class PosePopFaceARView: ExpoView, ARSCNViewDelegate, ARSessionDelegate {
  let onStatusChanged = EventDispatcher()

  private let sceneView = ARSCNView(frame: .zero)
  private weak var trackedFaceNode: SCNNode?
  private var latestFaceAnchor: ARFaceAnchor?
  private var hasStarted = false
  private var lastReportedStatus = "idle"
  private var stickerImageCache: [String: UIImage] = [:]
  private let stickerCacheLock = NSLock()

  var selectedEffect: String = "pink-glasses" {
    didSet { DispatchQueue.main.async { self.rebuildAccessory() } }
  }

  var effectMode: String = "2d" {
    didSet { DispatchQueue.main.async { self.rebuildAccessory() } }
  }

  /// 0...1 intensity supplied by the Face FX strength selector.
  var intensity: Double = 0.85 {
    didSet { DispatchQueue.main.async { self.rebuildAccessory() } }
  }

  var isActive: Bool = true {
    didSet {
      if isActive { startSessionIfPossible() } else { stopSession() }
    }
  }

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    layer.cornerRadius = 24
    backgroundColor = .black

    sceneView.translatesAutoresizingMaskIntoConstraints = false
    sceneView.delegate = self
    sceneView.session.delegate = self
    sceneView.scene = SCNScene()
    sceneView.automaticallyUpdatesLighting = true
    sceneView.antialiasingMode = .multisampling2X
    sceneView.preferredFramesPerSecond = 30
    sceneView.contentMode = .scaleAspectFill
    sceneView.backgroundColor = .black
    addSubview(sceneView)

    NSLayoutConstraint.activate([
      sceneView.leadingAnchor.constraint(equalTo: leadingAnchor),
      sceneView.trailingAnchor.constraint(equalTo: trailingAnchor),
      sceneView.topAnchor.constraint(equalTo: topAnchor),
      sceneView.bottomAnchor.constraint(equalTo: bottomAnchor)
    ])
  }

  public override func didMoveToWindow() {
    super.didMoveToWindow()
    if window != nil && isActive { startSessionIfPossible() } else { stopSession() }
  }

  deinit { sceneView.session.pause() }

  private func reportStatus(_ status: String, message: String? = nil) {
    guard status != lastReportedStatus || message != nil else { return }
    lastReportedStatus = status
    var payload: [String: String] = ["status": status, "mode": effectMode, "effect": selectedEffect]
    if let message { payload["message"] = message }
    DispatchQueue.main.async { self.onStatusChanged(payload) }
  }

  private func startSessionIfPossible() {
    guard window != nil, isActive, !hasStarted else { return }
    guard ARFaceTrackingConfiguration.isSupported else {
      reportStatus("unsupported", message: "Perangkat ini tidak mendukung ARKit Face Tracking / TrueDepth.")
      return
    }

    let configuration = ARFaceTrackingConfiguration()
    configuration.isLightEstimationEnabled = true
    configuration.maximumNumberOfTrackedFaces = 1
    sceneView.session.run(configuration, options: [.resetTracking, .removeExistingAnchors])
    hasStarted = true
    reportStatus("starting")
  }

  private func stopSession() {
    guard hasStarted else { return }
    sceneView.session.pause()
    hasStarted = false
    trackedFaceNode = nil
    latestFaceAnchor = nil
    reportStatus("paused")
  }

  public func renderer(_ renderer: SCNSceneRenderer, nodeFor anchor: ARAnchor) -> SCNNode? {
    guard let faceAnchor = anchor as? ARFaceAnchor else { return nil }
    let root = SCNNode()
    root.name = "posepop-face-effect-root"
    latestFaceAnchor = faceAnchor
    buildEffect(on: root, face: faceAnchor)
    trackedFaceNode = root
    reportStatus("tracking")
    return root
  }

  public func renderer(_ renderer: SCNSceneRenderer, didUpdate node: SCNNode, for anchor: ARAnchor) {
    guard let faceAnchor = anchor as? ARFaceAnchor else { return }
    latestFaceAnchor = faceAnchor
    if trackedFaceNode !== node {
      trackedFaceNode = node
      buildEffect(on: node, face: faceAnchor)
    } else if effectMode == "2d", selectedEffect == "face-contour",
              let meshNode = node.childNode(withName: "posepop-face-contour", recursively: false),
              let mesh = meshNode.geometry as? ARSCNFaceGeometry {
      mesh.update(from: faceAnchor.geometry)
    }
    reportStatus("tracking")
  }

  public func renderer(_ renderer: SCNSceneRenderer, didRemove node: SCNNode, for anchor: ARAnchor) {
    guard anchor is ARFaceAnchor else { return }
    if trackedFaceNode === node {
      trackedFaceNode = nil
      latestFaceAnchor = nil
    }
    reportStatus("face-lost", message: "Wajah tidak terlihat. Arahkan wajah ke kamera depan.")
  }

  // MARK: - AR session state

  public func session(_ session: ARSession, didFailWithError error: Error) {
    reportStatus("error", message: error.localizedDescription)
  }

  public func sessionWasInterrupted(_ session: ARSession) {
    reportStatus("interrupted", message: "Face tracking dijeda oleh sistem. Tutup aplikasi lain yang memakai kamera lalu coba lagi.")
  }

  public func sessionInterruptionEnded(_ session: ARSession) {
    guard isActive else { return }
    hasStarted = false
    startSessionIfPossible()
  }

  private func rebuildAccessory() {
    guard let root = trackedFaceNode, let face = latestFaceAnchor else { return }
    buildEffect(on: root, face: face)
  }

  private func buildEffect(on root: SCNNode, face: ARFaceAnchor) {
    root.childNodes.forEach { $0.removeFromParentNode() }
    let level = CGFloat(max(0.15, min(1.0, intensity)))

    if effectMode == "2d" {
      if selectedEffect == "face-contour" {
        if let contour = makeFaceContour(face: face, intensity: level) { root.addChildNode(contour) }
      } else {
        root.addChildNode(make2DSticker(effect: selectedEffect, face: face, intensity: level))
      }
    } else {
      if selectedEffect == "glasses" || selectedEffect == "sunglasses" {
        root.addChildNode(makeTrackedGlasses(face: face, dark: selectedEffect == "sunglasses", intensity: level))
      } else {
        let accessory = makeAccessory(effect: selectedEffect)
        let left = face.leftEyeTransform.columns.3
        let right = face.rightEyeTransform.columns.3
        let eyeDistance = simd_distance(SIMD3<Float>(left.x, left.y, left.z), SIMD3<Float>(right.x, right.y, right.z))
        let proportionalScale = max(0.72, min(1.5, CGFloat(eyeDistance / 0.065)))
        let effectScale = Float(proportionalScale * (0.86 + level * 0.28))
        accessory.scale = SCNVector3(effectScale, effectScale, effectScale)
        accessory.opacity = CGFloat(level)
        root.addChildNode(accessory)
      }
    }
  }

  // MARK: - 2D face stickers, positioned using ARKit eye landmarks

  private func make2DSticker(effect: String, face: ARFaceAnchor, intensity: CGFloat) -> SCNNode {
    let left = face.leftEyeTransform.columns.3
    let right = face.rightEyeTransform.columns.3
    let leftEye = SIMD3<Float>(left.x, left.y, left.z)
    let rightEye = SIMD3<Float>(right.x, right.y, right.z)
    let center = (leftEye + rightEye) * 0.5
    let eyeDistance = max(0.045, simd_distance(leftEye, rightEye))

    var widthRatio: Float = 2.6
    var heightRatio: Float = 0.95
    var yOffset: Float = 0.02
    var xOffset: Float = 0
    switch effect {
    case "heart-glasses", "pink-glasses":
      widthRatio = 2.75; heightRatio = 1.05; yOffset = 0.015
    case "cat-whiskers":
      widthRatio = 3.25; heightRatio = 0.95; yOffset = -0.58
    case "cat-nose":
      widthRatio = 0.88; heightRatio = 0.78; yOffset = -0.52
    case "soft-mustache":
      widthRatio = 1.55; heightRatio = 0.48; yOffset = -0.64
    case "soft-blush":
      widthRatio = 2.9; heightRatio = 0.82; yOffset = -0.60
    case "flower-crown":
      widthRatio = 3.15; heightRatio = 0.82; yOffset = 0.90
    case "bow-ribbon":
      widthRatio = 1.35; heightRatio = 0.95; yOffset = 0.90; xOffset = Float(eyeDistance) * 0.92
    case "sparkle-freckles":
      widthRatio = 2.85; heightRatio = 0.88; yOffset = -0.55
    case "floating-hearts":
      widthRatio = 2.8; heightRatio = 1.05; yOffset = 1.18
    default:
      break
    }

    let plane = SCNPlane(width: CGFloat(eyeDistance * widthRatio), height: CGFloat(eyeDistance * heightRatio))
    let material = SCNMaterial()
    material.diffuse.contents = makeStickerImage(effect: effect)
    material.lightingModel = .constant
    material.isDoubleSided = true
    material.writesToDepthBuffer = false
    material.readsFromDepthBuffer = false
    material.transparency = intensity
    material.blendMode = .alpha
    plane.firstMaterial = material

    let node = SCNNode(geometry: plane)
    node.name = "posepop-2d-\(effect)"
    node.position = SCNVector3(center.x + xOffset, center.y + eyeDistance * yOffset, center.z + eyeDistance * 0.14)
    node.eulerAngles.z = atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x)
    return node
  }

  private func makeFaceContour(face: ARFaceAnchor, intensity: CGFloat) -> SCNNode? {
    guard let device = sceneView.device, let geometry = ARSCNFaceGeometry(device: device, fillMesh: false) else { return nil }
    geometry.update(from: face.geometry)
    let material = SCNMaterial()
    material.diffuse.contents = UIColor(red: 0.58, green: 0.83, blue: 1, alpha: 1)
    material.emission.contents = UIColor(red: 0.27, green: 0.56, blue: 0.95, alpha: 0.65)
    material.lightingModel = .constant
    material.fillMode = .lines
    material.isDoubleSided = true
    material.writesToDepthBuffer = false
    material.transparency = intensity
    geometry.firstMaterial = material
    let node = SCNNode(geometry: geometry)
    node.name = "posepop-face-contour"
    return node
  }

  private func makeTrackedGlasses(face: ARFaceAnchor, dark: Bool, intensity: CGFloat) -> SCNNode {
    let left = face.leftEyeTransform.columns.3
    let right = face.rightEyeTransform.columns.3
    let leftEye = SIMD3<Float>(left.x, left.y, left.z)
    let rightEye = SIMD3<Float>(right.x, right.y, right.z)
    let eyeDistance = max(0.045, simd_distance(leftEye, rightEye))
    let root = SCNNode()
    let frameColor = dark ? UIColor(red: 0.08, green: 0.10, blue: 0.16, alpha: 1) : UIColor(red: 0.91, green: 0.34, blue: 0.62, alpha: 1)
    let lensColor = dark ? UIColor(red: 0.08, green: 0.14, blue: 0.22, alpha: 0.94) : UIColor(red: 1, green: 0.70, blue: 0.84, alpha: 0.24)
    let frame = material(frameColor, metalness: 0.32, roughness: 0.22)
    frame.transparency = intensity
    let lens = material(lensColor, metalness: 0.16, roughness: 0.16)
    lens.transparency = (dark ? 0.96 : 0.72) * intensity

    for eye in [leftEye, rightEye] {
      let ring = SCNTorus(ringRadius: CGFloat(eyeDistance * 0.30), pipeRadius: CGFloat(eyeDistance * 0.045))
      ring.firstMaterial = frame
      let ringNode = SCNNode(geometry: ring)
      ringNode.position = SCNVector3(eye.x, eye.y, eye.z + eyeDistance * 0.12)
      root.addChildNode(ringNode)

      let lensShape = SCNSphere(radius: CGFloat(eyeDistance * 0.27))
      lensShape.firstMaterial = lens
      let lensNode = SCNNode(geometry: lensShape)
      lensNode.scale = SCNVector3(1, 0.76, 0.12)
      lensNode.position = SCNVector3(eye.x, eye.y, eye.z + eyeDistance * 0.10)
      root.addChildNode(lensNode)
    }

    let center = (leftEye + rightEye) * 0.5
    let bridge = SCNCylinder(radius: CGFloat(eyeDistance * 0.045), height: CGFloat(eyeDistance * 0.38))
    bridge.firstMaterial = frame
    let bridgeNode = SCNNode(geometry: bridge)
    bridgeNode.eulerAngles.z = .pi / 2
    bridgeNode.position = SCNVector3(center.x, center.y, center.z + eyeDistance * 0.12)
    root.addChildNode(bridgeNode)
    return root
  }

  private func makeStickerImage(effect: String) -> UIImage {
    stickerCacheLock.lock()
    if let cached = stickerImageCache[effect] {
      stickerCacheLock.unlock()
      return cached
    }
    stickerCacheLock.unlock()

    let rendered = drawStickerImage(effect: effect)
    stickerCacheLock.lock()
    stickerImageCache[effect] = rendered
    stickerCacheLock.unlock()
    return rendered
  }

  private func drawStickerImage(effect: String) -> UIImage {
    let size = CGSize(width: 1024, height: 420)
    let renderer = UIGraphicsImageRenderer(size: size)
    return renderer.image { context in
      let cg = context.cgContext
      cg.setAllowsAntialiasing(true)
      cg.setShouldAntialias(true)

      func color(_ hex: UInt32, alpha: CGFloat = 1) -> UIColor {
        UIColor(red: CGFloat((hex >> 16) & 0xFF) / 255,
                green: CGFloat((hex >> 8) & 0xFF) / 255,
                blue: CGFloat(hex & 0xFF) / 255,
                alpha: alpha)
      }
      func drawHeart(at point: CGPoint, width: CGFloat, fill: UIColor, stroke: UIColor? = nil) {
        let path = UIBezierPath()
        path.move(to: CGPoint(x: point.x, y: point.y + width * 0.35))
        path.addCurve(to: CGPoint(x: point.x, y: point.y + width * 0.92), controlPoint1: CGPoint(x: point.x - width * 0.9, y: point.y - width * 0.18), controlPoint2: CGPoint(x: point.x - width * 0.92, y: point.y + width * 0.58))
        path.addCurve(to: CGPoint(x: point.x, y: point.y + width * 0.35), controlPoint1: CGPoint(x: point.x + width * 0.92, y: point.y + width * 0.58), controlPoint2: CGPoint(x: point.x + width * 0.9, y: point.y - width * 0.18))
        fill.setFill(); path.fill()
        if let stroke { stroke.setStroke(); path.lineWidth = 7; path.stroke() }
      }
      func drawFlower(center: CGPoint, radius: CGFloat, petal: UIColor, middle: UIColor) {
        for index in 0..<5 {
          let angle = CGFloat(index) * (.pi * 2 / 5) - .pi / 2
          let p = CGPoint(x: center.x + cos(angle) * radius * 0.62, y: center.y + sin(angle) * radius * 0.62)
          let petalPath = UIBezierPath(ovalIn: CGRect(x: p.x - radius * 0.38, y: p.y - radius * 0.38, width: radius * 0.76, height: radius * 0.76))
          petal.setFill(); petalPath.fill()
        }
        let centerPath = UIBezierPath(ovalIn: CGRect(x: center.x - radius * 0.28, y: center.y - radius * 0.28, width: radius * 0.56, height: radius * 0.56))
        middle.setFill(); centerPath.fill()
      }

      switch effect {
      case "heart-glasses":
        let frame = color(0xE85C9A)
        drawHeart(at: CGPoint(x: 340, y: 110), width: 150, fill: color(0xFF86BC, alpha: 0.72), stroke: frame)
        drawHeart(at: CGPoint(x: 684, y: 110), width: 150, fill: color(0xFF86BC, alpha: 0.72), stroke: frame)
        let bridge = UIBezierPath(); bridge.move(to: CGPoint(x: 485, y: 190)); bridge.addQuadCurve(to: CGPoint(x: 540, y: 190), controlPoint: CGPoint(x: 512, y: 155))
        frame.setStroke(); bridge.lineWidth = 13; bridge.stroke()
      case "pink-glasses":
        let frame = color(0xF06FA8)
        for x: CGFloat in [170, 570] {
          let rect = CGRect(x: x, y: 95, width: 285, height: 190)
          let lens = UIBezierPath(roundedRect: rect, cornerRadius: 72)
          color(0xFFD7EA, alpha: 0.42).setFill(); lens.fill()
          frame.setStroke(); lens.lineWidth = 24; lens.stroke()
          color(0xFFFFFF, alpha: 0.8).setStroke()
          let shine = UIBezierPath(); shine.move(to: CGPoint(x: x + 48, y: 132)); shine.addLine(to: CGPoint(x: x + 102, y: 132)); shine.lineWidth = 9; shine.stroke()
        }
        let bridge = UIBezierPath(); bridge.move(to: CGPoint(x: 455, y: 182)); bridge.addQuadCurve(to: CGPoint(x: 570, y: 182), controlPoint: CGPoint(x: 512, y: 150)); frame.setStroke(); bridge.lineWidth = 20; bridge.stroke()
      case "cat-whiskers":
        let whisker = color(0x5A5268, alpha: 0.92)
        whisker.setStroke()
        for side in 0..<2 {
          let offset: CGFloat = side == 0 ? 0 : 1024
          for index in 0..<3 {
            let y = CGFloat(160 + index * 58)
            let path = UIBezierPath(); path.move(to: CGPoint(x: 490 + (side == 0 ? -5 : 5), y: 210)); path.addQuadCurve(to: CGPoint(x: side == 0 ? 120 : 904, y: y), controlPoint: CGPoint(x: side == 0 ? 245 : 780, y: y - 16))
            path.lineWidth = 10; path.lineCapStyle = .round; path.stroke()
          }
          _ = offset
        }
        drawHeart(at: CGPoint(x: 512, y: 185), width: 34, fill: color(0xF58CAA))
      case "cat-nose":
        let nose = UIBezierPath(); nose.move(to: CGPoint(x: 512, y: 170)); nose.addLine(to: CGPoint(x: 458, y: 235)); nose.addQuadCurve(to: CGPoint(x: 566, y: 235), controlPoint: CGPoint(x: 512, y: 275)); nose.close(); color(0xF28FAF).setFill(); nose.fill()
        let mouth = UIBezierPath(); mouth.move(to: CGPoint(x: 512, y: 236)); mouth.addLine(to: CGPoint(x: 512, y: 290)); mouth.addCurve(to: CGPoint(x: 445, y: 280), controlPoint1: CGPoint(x: 488, y: 330), controlPoint2: CGPoint(x: 455, y: 320)); mouth.move(to: CGPoint(x: 512, y: 290)); mouth.addCurve(to: CGPoint(x: 579, y: 280), controlPoint1: CGPoint(x: 569, y: 320), controlPoint2: CGPoint(x: 536, y: 330)); color(0x80536A).setStroke(); mouth.lineWidth = 9; mouth.stroke()
      case "soft-mustache":
        let mustache = UIBezierPath()
        mustache.move(to: CGPoint(x: 512, y: 190))
        mustache.addCurve(to: CGPoint(x: 230, y: 275), controlPoint1: CGPoint(x: 382, y: 130), controlPoint2: CGPoint(x: 280, y: 198))
        mustache.addCurve(to: CGPoint(x: 504, y: 220), controlPoint1: CGPoint(x: 365, y: 350), controlPoint2: CGPoint(x: 455, y: 325))
        mustache.addCurve(to: CGPoint(x: 794, y: 275), controlPoint1: CGPoint(x: 570, y: 325), controlPoint2: CGPoint(x: 655, y: 350))
        mustache.addCurve(to: CGPoint(x: 512, y: 190), controlPoint1: CGPoint(x: 744, y: 198), controlPoint2: CGPoint(x: 642, y: 130))
        color(0x624A45).setFill(); mustache.fill()
      case "soft-blush":
        for x: CGFloat in [210, 814] {
          let rect = CGRect(x: x - 110, y: 115, width: 220, height: 150)
          let gradient = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: [color(0xFF82B0, alpha: 0.03).cgColor, color(0xFF75A8, alpha: 0.32).cgColor] as CFArray, locations: [0, 1])!
          cg.saveGState(); cg.addEllipse(in: rect); cg.clip(); cg.drawRadialGradient(gradient, startCenter: CGPoint(x: x, y: 190), startRadius: 5, endCenter: CGPoint(x: x, y: 190), endRadius: 120, options: []); cg.restoreGState()
        }
      case "flower-crown":
        let vine = UIBezierPath(); vine.move(to: CGPoint(x: 120, y: 300)); vine.addQuadCurve(to: CGPoint(x: 900, y: 300), controlPoint: CGPoint(x: 512, y: 20)); color(0x79B98F).setStroke(); vine.lineWidth = 15; vine.stroke()
        for x: CGFloat in [190, 315, 440, 565, 690, 815] {
          drawFlower(center: CGPoint(x: x, y: 220 + abs(x - 512) * 0.08), radius: 55, petal: x.truncatingRemainder(dividingBy: 2) == 0 ? color(0xFFB6CF) : color(0xFFF0A4), middle: color(0xFFD66E))
        }
      case "bow-ribbon":
        let left = UIBezierPath(); left.move(to: CGPoint(x: 510, y: 218)); left.addCurve(to: CGPoint(x: 180, y: 100), controlPoint1: CGPoint(x: 240, y: 25), controlPoint2: CGPoint(x: 90, y: 260)); left.addCurve(to: CGPoint(x: 510, y: 218), controlPoint1: CGPoint(x: 340, y: 330), controlPoint2: CGPoint(x: 390, y: 290)); left.close()
        let right = UIBezierPath(); right.move(to: CGPoint(x: 514, y: 218)); right.addCurve(to: CGPoint(x: 844, y: 100), controlPoint1: CGPoint(x: 784, y: 25), controlPoint2: CGPoint(x: 934, y: 260)); right.addCurve(to: CGPoint(x: 514, y: 218), controlPoint1: CGPoint(x: 684, y: 330), controlPoint2: CGPoint(x: 634, y: 290)); right.close()
        color(0xF78EB8).setFill(); left.fill(); right.fill(); color(0xD9518F).setStroke(); left.lineWidth = 9; left.stroke(); right.lineWidth = 9; right.stroke()
        let knot = UIBezierPath(ovalIn: CGRect(x: 445, y: 165, width: 135, height: 125)); color(0xFCE1EF).setFill(); knot.fill()
      case "sparkle-freckles":
        for y: CGFloat in [175, 225] { for x: CGFloat in [310, 360, 410, 614, 664, 714] { let dot = UIBezierPath(ovalIn: CGRect(x: x, y: y, width: 19, height: 19)); color(0xD9888D, alpha: 0.85).setFill(); dot.fill() } }
      case "floating-hearts":
        drawHeart(at: CGPoint(x: 220, y: 150), width: 75, fill: color(0xFF85B4))
        drawHeart(at: CGPoint(x: 510, y: 55), width: 105, fill: color(0xEF6299))
        drawHeart(at: CGPoint(x: 800, y: 150), width: 75, fill: color(0xFF85B4))
        for point in [CGPoint(x: 95, y: 55), CGPoint(x: 930, y: 60), CGPoint(x: 510, y: 330)] {
          let path = UIBezierPath(); path.move(to: CGPoint(x: point.x, y: point.y - 22)); path.addLine(to: CGPoint(x: point.x, y: point.y + 22)); path.move(to: CGPoint(x: point.x - 22, y: point.y)); path.addLine(to: CGPoint(x: point.x + 22, y: point.y)); color(0xFFFFFF).setStroke(); path.lineWidth = 8; path.stroke()
        }
      default:
        break
      }
    }
  }

  // MARK: - 3D accessories

  private func material(_ color: UIColor, metalness: CGFloat = 0.08, roughness: CGFloat = 0.28) -> SCNMaterial {
    let material = SCNMaterial()
    material.diffuse.contents = color
    material.metalness.contents = metalness
    material.roughness.contents = roughness
    material.lightingModel = .physicallyBased
    material.isDoubleSided = true
    return material
  }

  private func makeAccessory(effect: String) -> SCNNode {
    let root = SCNNode()
    switch effect {
    case "glasses":
      let frame = material(UIColor(red: 0.17, green: 0.28, blue: 0.48, alpha: 1), metalness: 0.45)
      let lens = material(UIColor(red: 0.55, green: 0.78, blue: 1, alpha: 0.28), metalness: 0.2)
      for x: Float in [-0.045, 0.045] {
        let ring = SCNTorus(ringRadius: 0.036, pipeRadius: 0.0048)
        ring.firstMaterial = frame
        let lensNode = SCNNode(geometry: ring)
        lensNode.position = SCNVector3(x, 0.025, 0.096)
        root.addChildNode(lensNode)
        let glass = SCNSphere(radius: 0.033)
        glass.firstMaterial = lens
        let glassNode = SCNNode(geometry: glass)
        glassNode.scale = SCNVector3(1, 0.78, 0.12)
        glassNode.position = SCNVector3(x, 0.025, 0.094)
        root.addChildNode(glassNode)
      }
      let bridge = SCNCylinder(radius: 0.004, height: 0.021)
      bridge.firstMaterial = frame
      let bridgeNode = SCNNode(geometry: bridge)
      bridgeNode.eulerAngles.z = .pi / 2
      bridgeNode.position = SCNVector3(0, 0.025, 0.096)
      root.addChildNode(bridgeNode)
      addTemple(root, x: -0.08, color: UIColor(red: 0.17, green: 0.28, blue: 0.48, alpha: 1))
      addTemple(root, x: 0.08, color: UIColor(red: 0.17, green: 0.28, blue: 0.48, alpha: 1))

    case "sunglasses":
      let frame = material(UIColor(red: 0.08, green: 0.10, blue: 0.16, alpha: 1), metalness: 0.25)
      let lens = material(UIColor(red: 0.09, green: 0.14, blue: 0.22, alpha: 0.96), metalness: 0.3, roughness: 0.12)
      for x: Float in [-0.045, 0.045] {
        let glass = SCNSphere(radius: 0.038)
        glass.firstMaterial = lens
        let node = SCNNode(geometry: glass)
        node.scale = SCNVector3(1, 0.72, 0.18)
        node.position = SCNVector3(x, 0.024, 0.097)
        root.addChildNode(node)
        let rim = SCNTorus(ringRadius: 0.039, pipeRadius: 0.004)
        rim.firstMaterial = frame
        let rimNode = SCNNode(geometry: rim)
        rimNode.position = SCNVector3(x, 0.024, 0.098)
        root.addChildNode(rimNode)
      }
      let bridge = SCNBox(width: 0.025, height: 0.006, length: 0.006, chamferRadius: 0.003)
      bridge.firstMaterial = frame
      let bridgeNode = SCNNode(geometry: bridge)
      bridgeNode.position = SCNVector3(0, 0.025, 0.10)
      root.addChildNode(bridgeNode)

    case "bunny":
      addEarPair(root, color: UIColor(red: 1, green: 0.83, blue: 0.88, alpha: 1), inner: UIColor(red: 1, green: 0.52, blue: 0.67, alpha: 1), length: 0.17)
      addBunnyNose(root)

    case "cat":
      for x: Float in [-0.055, 0.055] {
        let ear = SCNPyramid(width: 0.085, height: 0.12, length: 0.07)
        ear.firstMaterial = material(UIColor(red: 0.97, green: 0.83, blue: 0.93, alpha: 1))
        let node = SCNNode(geometry: ear)
        node.position = SCNVector3(x, 0.105, 0.015)
        node.eulerAngles.z = x < 0 ? 0.18 : -0.18
        root.addChildNode(node)
      }
      addCheek(root, x: -0.064)
      addCheek(root, x: 0.064)

    case "bear":
      for x: Float in [-0.075, 0.075] {
        let ear = SCNSphere(radius: 0.038)
        ear.firstMaterial = material(UIColor(red: 0.69, green: 0.48, blue: 0.34, alpha: 1))
        let node = SCNNode(geometry: ear)
        node.scale = SCNVector3(1, 1, 0.45)
        node.position = SCNVector3(x, 0.105, 0.005)
        root.addChildNode(node)
        let inner = SCNSphere(radius: 0.019)
        inner.firstMaterial = material(UIColor(red: 1, green: 0.79, blue: 0.75, alpha: 1))
        let innerNode = SCNNode(geometry: inner)
        innerNode.scale = SCNVector3(1, 1, 0.35)
        innerNode.position = SCNVector3(x, 0.105, 0.025)
        root.addChildNode(innerNode)
      }

    case "crown":
      let band = SCNTorus(ringRadius: 0.075, pipeRadius: 0.009)
      band.firstMaterial = material(UIColor(red: 1, green: 0.75, blue: 0.24, alpha: 1), metalness: 0.7, roughness: 0.18)
      let bandNode = SCNNode(geometry: band)
      bandNode.position = SCNVector3(0, 0.115, -0.005)
      bandNode.scale = SCNVector3(1, 0.45, 0.7)
      root.addChildNode(bandNode)
      let points: [Float] = [-0.052, -0.025, 0, 0.025, 0.052]
      for (index, x) in points.enumerated() {
        let gem = SCNSphere(radius: index == 2 ? 0.018 : 0.012)
        gem.firstMaterial = material(index == 2 ? UIColor.systemPink : UIColor.systemYellow, metalness: 0.65)
        let node = SCNNode(geometry: gem)
        node.position = SCNVector3(x, 0.15 + (index == 2 ? 0.02 : 0), 0.005)
        root.addChildNode(node)
      }

    case "hat":
      let capMaterial = material(UIColor(red: 0.28, green: 0.60, blue: 0.98, alpha: 1), metalness: 0.18, roughness: 0.34)
      let cap = SCNSphere(radius: 0.082)
      cap.firstMaterial = capMaterial
      let capNode = SCNNode(geometry: cap)
      capNode.scale = SCNVector3(1.08, 0.48, 0.92)
      capNode.position = SCNVector3(0, 0.125, -0.006)
      root.addChildNode(capNode)
      let brim = SCNCylinder(radius: 0.105, height: 0.012)
      brim.firstMaterial = material(UIColor(red: 0.18, green: 0.42, blue: 0.82, alpha: 1), metalness: 0.1, roughness: 0.4)
      let brimNode = SCNNode(geometry: brim)
      brimNode.scale = SCNVector3(1, 1, 0.58)
      brimNode.position = SCNVector3(0, 0.09, 0.052)
      root.addChildNode(brimNode)
      let button = SCNSphere(radius: 0.009)
      button.firstMaterial = material(.systemYellow, metalness: 0.5)
      let buttonNode = SCNNode(geometry: button)
      buttonNode.position = SCNVector3(0, 0.16, 0.01)
      root.addChildNode(buttonNode)

    case "rainbow":
      let colors: [UIColor] = [.systemPink, .systemOrange, .systemYellow, .systemGreen, .systemBlue, .systemPurple]
      for index in 0..<colors.count {
        let torus = SCNTorus(ringRadius: CGFloat(0.09 + Double(index) * 0.009), pipeRadius: 0.006)
        torus.firstMaterial = material(colors[index], metalness: 0.12, roughness: 0.3)
        let node = SCNNode(geometry: torus)
        node.position = SCNVector3(0, 0.14, -0.015 - Float(index) * 0.001)
        node.scale = SCNVector3(1, 0.5, 0.2)
        root.addChildNode(node)
      }

    case "heart":
      let text = SCNText(string: "♥", extrusionDepth: 0.006)
      text.font = UIFont.systemFont(ofSize: 0.18, weight: .heavy)
      text.firstMaterial = material(UIColor.systemPink, metalness: 0.15, roughness: 0.25)
      let node = SCNNode(geometry: text)
      node.scale = SCNVector3(0.7, 0.7, 0.7)
      node.position = SCNVector3(-0.055, 0.105, 0.03)
      root.addChildNode(node)
      addCheek(root, x: -0.065)
      addCheek(root, x: 0.065)

    default:
      break
    }
    return root
  }

  private func addTemple(_ root: SCNNode, x: Float, color: UIColor) {
    let geometry = SCNCapsule(capRadius: 0.003, height: 0.09)
    geometry.firstMaterial = material(color)
    let node = SCNNode(geometry: geometry)
    node.eulerAngles.x = .pi / 2
    node.position = SCNVector3(x, 0.025, 0.045)
    root.addChildNode(node)
  }

  private func addEarPair(_ root: SCNNode, color: UIColor, inner: UIColor, length: CGFloat) {
    for x: Float in [-0.045, 0.045] {
      let ear = SCNCapsule(capRadius: 0.025, height: length)
      ear.firstMaterial = material(color)
      let node = SCNNode(geometry: ear)
      node.position = SCNVector3(x, 0.15, 0.005)
      node.eulerAngles.z = x < 0 ? 0.12 : -0.12
      root.addChildNode(node)
      let innerEar = SCNCapsule(capRadius: 0.012, height: length * 0.72)
      innerEar.firstMaterial = material(inner)
      let innerNode = SCNNode(geometry: innerEar)
      innerNode.position = SCNVector3(x, 0.15, 0.029)
      innerNode.eulerAngles.z = x < 0 ? 0.12 : -0.12
      root.addChildNode(innerNode)
    }
  }

  private func addBunnyNose(_ root: SCNNode) {
    let nose = SCNSphere(radius: 0.013)
    nose.firstMaterial = material(UIColor.systemPink)
    let node = SCNNode(geometry: nose)
    node.position = SCNVector3(0, -0.025, 0.105)
    root.addChildNode(node)
  }

  private func addCheek(_ root: SCNNode, x: Float) {
    let cheek = SCNSphere(radius: 0.018)
    cheek.firstMaterial = material(UIColor(red: 1, green: 0.48, blue: 0.62, alpha: 0.72))
    let node = SCNNode(geometry: cheek)
    node.scale = SCNVector3(1.25, 0.55, 0.18)
    node.position = SCNVector3(x, -0.035, 0.09)
    root.addChildNode(node)
  }

  func capture() throws -> [String: String] {
    let image = sceneView.snapshot()
    guard let data = image.jpegData(compressionQuality: 0.96) else {
      throw NSError(domain: "PosePopAR", code: 3, userInfo: [NSLocalizedDescriptionKey: "Gagal membuat gambar dari AR camera."])
    }
    let url = FileManager.default.temporaryDirectory.appendingPathComponent("posepop-face-\(UUID().uuidString).jpg")
    try data.write(to: url, options: .atomic)
    return ["uri": url.absoluteString]
  }
}
