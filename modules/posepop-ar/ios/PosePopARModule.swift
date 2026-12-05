import ExpoModulesCore
import Foundation

public final class PosePopARModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PosePopAR")

    View(PosePopFaceARView.self) {
      Name("FaceARView")
      Events("onStatusChanged")
      Prop("effect") { (view: PosePopFaceARView, effect: String) in
        view.selectedEffect = effect
      }
      Prop("effectMode") { (view: PosePopFaceARView, effectMode: String) in
        view.effectMode = effectMode
      }
      Prop("intensity") { (view: PosePopFaceARView, intensity: Double) in
        view.intensity = max(0.15, min(1.0, intensity))
      }
      Prop("isActive") { (view: PosePopFaceARView, isActive: Bool) in
        view.isActive = isActive
      }
      AsyncFunction("capture") { (view: PosePopFaceARView) throws -> [String: String] in
        try view.capture()
      }
    }

    View(PosePopBodyARView.self) {
      Name("BodyARView")
      Events("onStatusChanged")
      Prop("isActive") { (view: PosePopBodyARView, isActive: Bool) in
        view.isActive = isActive
      }
      AsyncFunction("capture") { (view: PosePopBodyARView) throws -> [String: String] in
        try view.capture()
      }
    }

    View(PosePopPose3DView.self) {
      Name("Pose3DView")
      Prop("poseJSON") { (view: PosePopPose3DView, poseJSON: String) in
        view.poseJSON = poseJSON
      }
    }

    AsyncFunction("analyzePoseImage") { (uri: String) throws -> [String: Any] in
      try PosePopPoseEstimator.analyze(imageURI: uri)
    }

    AsyncFunction("applyPhotoFilter") { (uri: String, filter: String, intensity: Double) throws -> String in
      try PosePopPhotoFilter.render(uri: uri, filter: filter, intensity: intensity)
    }

    AsyncFunction("autoCropPhoto") { (uri: String, aspectRatio: Double) throws -> String in
      try PosePopAutoCropper.render(uri: uri, targetAspectRatio: aspectRatio)
    }

    AsyncFunction("analyzeTemplate") { (uri: String) throws -> [String: Any] in
      try PosePopTemplateScanner.analyze(uri: uri)
    }
  }
}
