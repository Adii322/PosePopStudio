import Foundation
import CoreImage
import CoreGraphics
import ImageIO
import Vision
import UIKit

public enum PosePopAutoCropper {
  private static let context = CIContext(options: [.useSoftwareRenderer: false])

  public static func render(uri: String, targetAspectRatio: Double) throws -> String {
    let sourceURL: URL
    if let parsed = URL(string: uri), parsed.scheme != nil {
      sourceURL = parsed
    } else {
      sourceURL = URL(fileURLWithPath: uri)
    }

    guard let source = CIImage(contentsOf: sourceURL, options: [.applyOrientationProperty: true]) else {
      throw NSError(domain: "PosePopAR.AutoCrop", code: 1, userInfo: [NSLocalizedDescriptionKey: "Foto tidak dapat dibuka untuk auto crop."])
    }

    let extent = source.extent.integral
    let imageWidth = extent.width
    let imageHeight = extent.height
    guard imageWidth > 0, imageHeight > 0 else {
      throw NSError(domain: "PosePopAR.AutoCrop", code: 2, userInfo: [NSLocalizedDescriptionKey: "Ukuran foto tidak valid."])
    }

    let target = max(0.35, min(2.4, targetAspectRatio))
    let sourceRatio = imageWidth / imageHeight
    if abs(sourceRatio - target) < 0.015 {
      return sourceURL.absoluteString
    }

    // Detect people first so a crop is centered around the subjects rather than
    // blindly cutting the middle of a group portrait.
    let personBounds = detectPeople(in: sourceURL) ?? source.extent
    let expanded = personBounds.insetBy(dx: -personBounds.width * 0.12, dy: -personBounds.height * 0.10).intersection(source.extent)

    var cropWidth = imageWidth
    var cropHeight = imageHeight
    if sourceRatio > target {
      cropWidth = imageHeight * target
    } else {
      cropHeight = imageWidth / target
    }

    let centerX = expanded.midX
    let centerY = expanded.midY
    var originX = centerX - cropWidth / 2
    var originY = centerY - cropHeight / 2

    // Keep the entire detected group inside the crop whenever the requested
    // frame ratio allows it; otherwise prioritize a centered group crop.
    if expanded.width <= cropWidth {
      originX = min(max(originX, expanded.maxX - cropWidth), expanded.minX)
    }
    if expanded.height <= cropHeight {
      originY = min(max(originY, expanded.maxY - cropHeight), expanded.minY)
    }

    originX = min(max(originX, extent.minX), extent.maxX - cropWidth)
    originY = min(max(originY, extent.minY), extent.maxY - cropHeight)

    let cropRect = CGRect(x: originX, y: originY, width: cropWidth, height: cropHeight).integral
    let cropped = source.cropped(to: cropRect)
    guard let cgImage = context.createCGImage(cropped, from: cropRect) else {
      throw NSError(domain: "PosePopAR.AutoCrop", code: 3, userInfo: [NSLocalizedDescriptionKey: "Auto crop tidak dapat dirender."])
    }

    let outputURL = FileManager.default.temporaryDirectory.appendingPathComponent("posepop-crop-\(UUID().uuidString).jpg")
    guard let data = UIImage(cgImage: cgImage).jpegData(compressionQuality: 0.96) else {
      throw NSError(domain: "PosePopAR.AutoCrop", code: 4, userInfo: [NSLocalizedDescriptionKey: "Foto hasil crop tidak dapat disimpan."])
    }
    try data.write(to: outputURL, options: .atomic)
    return outputURL.absoluteString
  }

  private static func detectPeople(in url: URL) -> CGRect? {
    let request = VNDetectHumanRectanglesRequest()
    request.upperBodyOnly = false
    let handler = VNImageRequestHandler(url: url, options: [:])
    do {
      try handler.perform([request])
      let observations = (request.results ?? []).filter { $0.confidence >= 0.25 }
      guard !observations.isEmpty else { return nil }
      let union = observations.reduce(CGRect.null) { partial, item in
        let box = item.boundingBox
        let rect = CGRect(x: box.minX, y: box.minY, width: box.width, height: box.height)
        return partial.isNull ? rect : partial.union(rect)
      }
      // Vision coordinates are normalized with a bottom-left origin.
      let first = observations[0]
      let width = first.boundingBox.width > 0 ? first.boundingBox.width : union.width
      let height = first.boundingBox.height > 0 ? first.boundingBox.height : union.height
      let normalizedUnion = union.width > 0 && union.height > 0 ? union : CGRect(x: 0.25, y: 0.25, width: width, height: height)
      let ciExtent = CIImage(contentsOf: url, options: [.applyOrientationProperty: true])?.extent ?? .zero
      guard ciExtent.width > 0, ciExtent.height > 0 else { return nil }
      return CGRect(
        x: ciExtent.minX + normalizedUnion.minX * ciExtent.width,
        y: ciExtent.minY + normalizedUnion.minY * ciExtent.height,
        width: normalizedUnion.width * ciExtent.width,
        height: normalizedUnion.height * ciExtent.height
      )
    } catch {
      return nil
    }
  }
}
