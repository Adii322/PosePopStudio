import ExpoModulesCore
import ARKit
import SceneKit
import UIKit
import simd

public final class PosePopBodyARView: ExpoView, ARSCNViewDelegate {
  let onStatusChanged = EventDispatcher()
  private let sceneView = ARSCNView(frame: .zero)
  private var hasStarted = false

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
    sceneView.scene = SCNScene()
    sceneView.automaticallyUpdatesLighting = true
    sceneView.antialiasingMode = .multisampling4X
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

  private func startSessionIfPossible() {
    guard window != nil, isActive, !hasStarted else { return }
    guard ARBodyTrackingConfiguration.isSupported else {
      onStatusChanged(["status": "unsupported", "message": "Pelacakan tubuh AR tidak didukung oleh perangkat ini."])
      return
    }
    let configuration = ARBodyTrackingConfiguration()
    configuration.automaticSkeletonScaleEstimationEnabled = true
    sceneView.session.run(configuration, options: [.resetTracking, .removeExistingAnchors])
    hasStarted = true
    onStatusChanged(["status": "starting"])
  }

  private func stopSession() {
    guard hasStarted else { return }
    sceneView.session.pause()
    hasStarted = false
    onStatusChanged(["status": "paused"])
  }

  public func renderer(_ renderer: SCNSceneRenderer, nodeFor anchor: ARAnchor) -> SCNNode? {
    guard let bodyAnchor = anchor as? ARBodyAnchor else { return nil }
    let root = SCNNode()
    root.name = "posepop-body-skeleton"
    updateSkeleton(root, from: bodyAnchor)
    DispatchQueue.main.async { self.onStatusChanged(["status": "tracking"]) }
    return root
  }

  public func renderer(_ renderer: SCNSceneRenderer, didUpdate node: SCNNode, for anchor: ARAnchor) {
    guard let bodyAnchor = anchor as? ARBodyAnchor else { return }
    updateSkeleton(node, from: bodyAnchor)
    DispatchQueue.main.async { self.onStatusChanged(["status": "tracking"]) }
  }

  private func updateSkeleton(_ root: SCNNode, from body: ARBodyAnchor) {
    let transforms = body.skeleton.jointModelTransforms
    let parents = body.skeleton.definition.parentIndices
    let positions: [SIMD3<Float>] = transforms.map { matrix in
      SIMD3<Float>(matrix.columns.3.x, matrix.columns.3.y, matrix.columns.3.z)
    }

    for index in positions.indices {
      let name = "joint-\(index)"
      let joint = root.childNode(withName: name, recursively: false) ?? {
        let sphere = SCNSphere(radius: 0.014)
        let material = SCNMaterial()
        material.diffuse.contents = UIColor(red: 0.60, green: 0.83, blue: 1.0, alpha: 0.92)
        material.emission.contents = UIColor(red: 0.18, green: 0.47, blue: 0.95, alpha: 0.34)
        sphere.firstMaterial = material
        let node = SCNNode(geometry: sphere)
        node.name = name
        root.addChildNode(node)
        return node
      }()
      let point = positions[index]
      joint.position = SCNVector3(point.x, point.y, point.z)
    }

    for index in positions.indices {
      guard index < parents.count else { continue }
      let parentIndex = Int(parents[index])
      guard parentIndex >= 0, parentIndex < positions.count else { continue }
      let start = positions[parentIndex]
      let end = positions[index]
      let vector = end - start
      let length = simd_length(vector)
      guard length > 0.002 else { continue }
      let name = "bone-\(index)"
      let bone = root.childNode(withName: name, recursively: false) ?? {
        let cylinder = SCNCylinder(radius: 0.008, height: CGFloat(length))
        let material = SCNMaterial()
        material.diffuse.contents = UIColor(red: 0.35, green: 0.69, blue: 1.0, alpha: 0.86)
        material.emission.contents = UIColor(red: 0.12, green: 0.34, blue: 0.70, alpha: 0.18)
        cylinder.firstMaterial = material
        let node = SCNNode(geometry: cylinder)
        node.name = name
        root.addChildNode(node)
        return node
      }()
      if let cylinder = bone.geometry as? SCNCylinder {
        cylinder.height = CGFloat(length)
      }
      let midpoint = (start + end) * 0.5
      bone.position = SCNVector3(midpoint.x, midpoint.y, midpoint.z)
      let direction = simd_normalize(vector)
      let rotation = simd_quatf(from: SIMD3<Float>(0, 1, 0), to: direction)
      bone.simdOrientation = rotation
    }
  }

  func capture() throws -> [String: String] {
    let image = sceneView.snapshot()
    guard let data = image.jpegData(compressionQuality: 0.94) else {
      throw NSError(domain: "PosePopAR", code: 2, userInfo: [NSLocalizedDescriptionKey: "Gagal mengambil gambar pelacakan tubuh."])
    }
    let url = FileManager.default.temporaryDirectory.appendingPathComponent("posepop-body-\(UUID().uuidString).jpg")
    try data.write(to: url, options: .atomic)
    return ["uri": url.absoluteString]
  }
}
