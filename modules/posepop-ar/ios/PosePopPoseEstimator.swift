import Foundation
import Vision
import ImageIO
import CoreGraphics

public enum PosePopPoseEstimator {
  public static func analyze(imageURI: String) throws -> [String: Any] {
    guard #available(iOS 17.0, *) else {
      throw NSError(domain: "PosePopAR", code: 10, userInfo: [NSLocalizedDescriptionKey: "Konversi pose 3D memerlukan iOS 17 atau lebih baru."])
    }

    let url: URL
    if let parsed = URL(string: imageURI), parsed.scheme != nil {
      url = parsed
    } else {
      url = URL(fileURLWithPath: imageURI)
    }

    let request = VNDetectHumanBodyPose3DRequest()
    request.preferBackgroundProcessing = true
    let imageSource = CGImageSourceCreateWithURL(url as CFURL, nil)

let properties = imageSource.flatMap {
    CGImageSourceCopyPropertiesAtIndex($0, 0, nil)
}

let rawOrientation =
    ((properties as? [CFString: Any])?[kCGImagePropertyOrientation] as? NSNumber)?
    .uint32Value ?? 1

let imageOrientation =
    CGImagePropertyOrientation(rawValue: rawOrientation) ?? .up

let handler = VNImageRequestHandler(
    url: url,
    orientation: imageOrientation,
    options: [:]
)
    try handler.perform([request])

    guard let observation = request.results?.first else {
      throw NSError(domain: "PosePopAR", code: 11, userInfo: [NSLocalizedDescriptionKey: "Tubuh tidak terdeteksi. Coba foto full-body dengan kepala dan kaki terlihat jelas."])
    }

    let joints: [(String, VNHumanBodyPose3DObservation.JointName)] = [
      ("topHead", .topHead),
      ("centerHead", .centerHead),
      ("centerShoulder", .centerShoulder),
      ("leftShoulder", .leftShoulder),
      ("rightShoulder", .rightShoulder),
      ("leftElbow", .leftElbow),
      ("rightElbow", .rightElbow),
      ("leftWrist", .leftWrist),
      ("rightWrist", .rightWrist),
      ("spine", .spine),
      ("root", .root),
      ("leftHip", .leftHip),
      ("rightHip", .rightHip),
      ("leftKnee", .leftKnee),
      ("rightKnee", .rightKnee),
      ("leftAnkle", .leftAnkle),
      ("rightAnkle", .rightAnkle)
    ]

    var output: [[String: Any]] = []
    for (name, jointName) in joints {
      guard let point = try? observation.recognizedPoint(jointName) else { continue }
      let matrix = point.position
      let position = matrix.columns.3
      output.append([
        "name": name,
        "x": Double(position.x),
        "y": Double(position.y),
        "z": Double(position.z),
      ])
    }

    guard output.count >= 8 else {
      throw NSError(domain: "PosePopAR", code: 12, userInfo: [NSLocalizedDescriptionKey: "Titik tubuh yang terdeteksi terlalu sedikit. Gunakan foto seluruh tubuh dengan pencahayaan yang baik."])
    }

    return [
      "joints": output,
      "source": "Apple Vision 3D Body Pose",
      "note": "Hasil ini adalah estimasi 17 titik sendi 3D untuk mannequin panduan, bukan rekonstruksi mesh tubuh fotorealistis."
    ]
  }
}
