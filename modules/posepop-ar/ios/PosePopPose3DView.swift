import ExpoModulesCore
import SceneKit
import UIKit
import simd

public final class PosePopPose3DView: ExpoView {
  private let sceneView = SCNView(frame: .zero)
  private let mannequinRoot = SCNNode()
  private var panRecognizer: UIPanGestureRecognizer!
  private var pinchRecognizer: UIPinchGestureRecognizer!

  var poseJSON: String = "[]" {
    didSet { DispatchQueue.main.async { self.rebuildPose() } }
  }

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    layer.cornerRadius = 20
    backgroundColor = .clear

    sceneView.translatesAutoresizingMaskIntoConstraints = false
    sceneView.scene = SCNScene()
    // Transparent SceneKit background allows this 3D mannequin to float over the live camera preview.
    sceneView.backgroundColor = .clear
    sceneView.isOpaque = false
    sceneView.layer.isOpaque = false
    sceneView.scene?.background.contents = UIColor.clear
    sceneView.allowsCameraControl = false
    sceneView.autoenablesDefaultLighting = true
    sceneView.antialiasingMode = .multisampling4X
    addSubview(sceneView)
    NSLayoutConstraint.activate([
      sceneView.leadingAnchor.constraint(equalTo: leadingAnchor),
      sceneView.trailingAnchor.constraint(equalTo: trailingAnchor),
      sceneView.topAnchor.constraint(equalTo: topAnchor),
      sceneView.bottomAnchor.constraint(equalTo: bottomAnchor)
    ])

    let camera = SCNCamera()
    camera.fieldOfView = 42
    let cameraNode = SCNNode()
    cameraNode.camera = camera
    cameraNode.position = SCNVector3(0, 0.08, 4.0)
    cameraNode.look(at: SCNVector3(0, 0.08, 0))
    sceneView.scene?.rootNode.addChildNode(cameraNode)

    let ambient = SCNNode()
    ambient.light = SCNLight()
    ambient.light?.type = .ambient
    ambient.light?.intensity = 650
    sceneView.scene?.rootNode.addChildNode(ambient)

    let key = SCNNode()
    key.light = SCNLight()
    key.light?.type = .directional
    key.light?.intensity = 900
    key.eulerAngles = SCNVector3(-0.8, 0.6, 0)
    sceneView.scene?.rootNode.addChildNode(key)

    mannequinRoot.name = "mannequin-root"
    sceneView.scene?.rootNode.addChildNode(mannequinRoot)

    panRecognizer = UIPanGestureRecognizer(target: self, action: #selector(handlePan(_:)))
    pinchRecognizer = UIPinchGestureRecognizer(target: self, action: #selector(handlePinch(_:)))
    sceneView.addGestureRecognizer(panRecognizer)
    sceneView.addGestureRecognizer(pinchRecognizer)
    addFloor()
  }

  private func addFloor() {
    let floor = SCNFloor()
    floor.reflectivity = 0
    floor.firstMaterial?.diffuse.contents = UIColor(red: 0.82, green: 0.89, blue: 0.98, alpha: 1)
    let node = SCNNode(geometry: floor)
    node.position = SCNVector3(0, -1.05, 0)
    node.opacity = 0.42
    sceneView.scene?.rootNode.addChildNode(node)
  }

  @objc private func handlePan(_ gesture: UIPanGestureRecognizer) {
    let delta = gesture.translation(in: sceneView)
    mannequinRoot.eulerAngles.y += Float(delta.x) * 0.008
    mannequinRoot.eulerAngles.x = max(-0.65, min(0.65, mannequinRoot.eulerAngles.x + Float(delta.y) * 0.004))
    gesture.setTranslation(.zero, in: sceneView)
  }

  @objc private func handlePinch(_ gesture: UIPinchGestureRecognizer) {
    guard let cameraNode = sceneView.scene?.rootNode.childNodes.first(where: { $0.camera != nil }) else { return }
    cameraNode.position.z = max(2.2, min(6.0, cameraNode.position.z / Float(gesture.scale)))
    gesture.scale = 1
  }

  private func material(_ color: UIColor) -> SCNMaterial {
    let material = SCNMaterial()
    material.diffuse.contents = color
    material.metalness.contents = 0.24
    material.roughness.contents = 0.22
    material.lightingModel = .physicallyBased
    return material
  }

  private func addBone(_ from: SIMD3<Float>, _ to: SIMD3<Float>, radius: CGFloat, color: UIColor, name: String) {
    let direction = to - from
    let length = simd_length(direction)
    guard length > 0.001 else { return }
    let cylinder = SCNCylinder(radius: radius, height: CGFloat(length))
    cylinder.firstMaterial = material(color)
    let node = SCNNode(geometry: cylinder)
    node.name = name
    let midpoint = (from + to) * 0.5
    node.position = SCNVector3(midpoint.x, midpoint.y, midpoint.z)
    node.simdOrientation = simd_quatf(from: SIMD3<Float>(0, 1, 0), to: simd_normalize(direction))
    mannequinRoot.addChildNode(node)
  }

  private func addJoint(_ point: SIMD3<Float>, radius: CGFloat, color: UIColor, name: String) {
    let sphere = SCNSphere(radius: radius)
    sphere.firstMaterial = material(color)
    let node = SCNNode(geometry: sphere)
    node.name = name
    node.position = SCNVector3(point.x, point.y, point.z)
    mannequinRoot.addChildNode(node)
  }

  private func addVolume(_ point: SIMD3<Float>, scale: SIMD3<Float>, color: UIColor, name: String) {
    let geometry = SCNSphere(radius: 1)
    geometry.firstMaterial = material(color)
    let node = SCNNode(geometry: geometry)
    node.name = name
    node.position = SCNVector3(point.x, point.y, point.z)
    node.scale = SCNVector3(scale.x, scale.y, scale.z)
    mannequinRoot.addChildNode(node)
  }

  private func rebuildPose() {
    mannequinRoot.childNodes.forEach { $0.removeFromParentNode() }
    guard let data = poseJSON.data(using: .utf8),
          let raw = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else { return }

    var points: [String: SIMD3<Float>] = [:]
    for entry in raw {
      guard let name = entry["name"] as? String,
            let x = entry["x"] as? NSNumber,
            let y = entry["y"] as? NSNumber,
            let z = entry["z"] as? NSNumber else { continue }
      points[name] = SIMD3<Float>(x.floatValue, y.floatValue, z.floatValue)
    }

    // Vision returns coordinates in meters around the pelvis root. Built-in poses use the same scale.
    let center = points["root"] ?? points["hips"] ?? SIMD3<Float>(0, 0, 0)
    let normalized = points.mapValues { $0 - center }
    let scale: Float = 2.15
    let p = normalized.mapValues { $0 * scale }

    let bonePairs: [(String, String, CGFloat)] = [
      ("centerHead", "centerShoulder", 0.065),
      ("topHead", "centerHead", 0.075),
      ("centerShoulder", "spine", 0.095),
      ("spine", "root", 0.105),
      ("centerShoulder", "leftShoulder", 0.052),
      ("centerShoulder", "rightShoulder", 0.052),
      ("leftShoulder", "leftElbow", 0.038),
      ("leftElbow", "leftWrist", 0.031),
      ("rightShoulder", "rightElbow", 0.038),
      ("rightElbow", "rightWrist", 0.031),
      ("root", "leftHip", 0.064),
      ("root", "rightHip", 0.064),
      ("leftHip", "leftKnee", 0.048),
      ("leftKnee", "leftAnkle", 0.038),
      ("rightHip", "rightKnee", 0.048),
      ("rightKnee", "rightAnkle", 0.038)
    ]

    // If a photo has no 3D shoulder center, infer it from left/right shoulder points.
    var final = p
    if final["centerShoulder"] == nil, let left = final["leftShoulder"], let right = final["rightShoulder"] {
      final["centerShoulder"] = (left + right) * 0.5
    }
    if final["spine"] == nil, let shoulder = final["centerShoulder"], let root = final["root"] {
      final["spine"] = (shoulder + root) * 0.5
    }
    if final["root"] == nil, let left = final["leftHip"], let right = final["rightHip"] {
      final["root"] = (left + right) * 0.5
    }

    // Soft translucent mannequin volumes make the joint rig read as a 3D figure.
    let bodyTint = UIColor(red: 0.78, green: 0.87, blue: 1, alpha: 0.84)
    if let shoulder = final["centerShoulder"], let spine = final["spine"] {
      addVolume((shoulder + spine) * 0.5, scale: SIMD3<Float>(0.19, 0.26, 0.105), color: bodyTint, name: "torso-volume")
    }
    if let root = final["root"] {
      addVolume(root, scale: SIMD3<Float>(0.17, 0.11, 0.105), color: bodyTint, name: "pelvis-volume")
    }
    if let head = final["centerHead"] {
      addVolume(head, scale: SIMD3<Float>(0.115, 0.15, 0.105), color: UIColor(red: 0.86, green: 0.91, blue: 1, alpha: 0.96), name: "head-volume")
    }

    for (a, b, radius) in bonePairs {
      if let start = final[a], let end = final[b] {
        let color = (a.contains("Head") || b.contains("Head"))
          ? UIColor(red: 0.82, green: 0.88, blue: 0.98, alpha: 1)
          : UIColor(red: 0.72, green: 0.84, blue: 0.98, alpha: 1)
        addBone(start, end, radius: radius, color: color, name: "bone-\(a)-\(b)")
      }
    }
    for (name, point) in final {
      if name == "centerHead" { continue }
      addJoint(point, radius: name.contains("Head") ? 0.065 : 0.033,
               color: UIColor(red: 0.88, green: 0.93, blue: 1, alpha: 1), name: "joint-\(name)")
    }

    if final["centerHead"] == nil {
      let head = SCNSphere(radius: 0.13)
      head.firstMaterial = material(UIColor(red: 0.87, green: 0.92, blue: 0.99, alpha: 1))
      let node = SCNNode(geometry: head)
      node.position = SCNVector3(0, 1.45, 0)
      mannequinRoot.addChildNode(node)
    }
  }
}
