import Foundation
import CoreImage
import CoreImage.CIFilterBuiltins
import CoreGraphics
import UIKit

public enum PosePopPhotoFilter {
  private static let context = CIContext(options: [.useSoftwareRenderer: false])

  public static func render(uri: String, filter: String, intensity: Double) throws -> String {
    let url: URL
    if let parsed = URL(string: uri), parsed.scheme != nil {
      url = parsed
    } else {
      url = URL(fileURLWithPath: uri)
    }
    guard var image = CIImage(contentsOf: url, options: [.applyOrientationProperty: true]) else {
      throw NSError(domain: "PosePopAR", code: 20, userInfo: [NSLocalizedDescriptionKey: "File foto tidak dapat dibuka untuk filter."])
    }

    let amount = max(0, min(1, intensity))
    switch filter {
    case "cream":
      let tone = CIFilter.temperatureAndTint()
      tone.inputImage = image
      tone.neutral = CIVector(x: 6500, y: 0)
      tone.targetNeutral = CIVector(x: 5900, y: 12 * amount)
      image = tone.outputImage ?? image
      let controls = CIFilter.colorControls()
      controls.inputImage = image
      controls.saturation = Float(1.04 + amount * 0.08)
      controls.contrast = Float(1.02 + amount * 0.05)
      controls.brightness = Float(0.015 * amount)
      image = controls.outputImage ?? image

    case "blush":
      let controls = CIFilter.colorControls()
      controls.inputImage = image
      controls.saturation = Float(1.08 + amount * 0.18)
      controls.contrast = 1.02
      image = controls.outputImage ?? image
      let temperature = CIFilter.temperatureAndTint()
      temperature.inputImage = image
      temperature.neutral = CIVector(x: 6500, y: 0)
      temperature.targetNeutral = CIVector(x: 6100, y: 22 * amount)
      image = temperature.outputImage ?? image

    case "dream":
      let bloom = CIFilter.bloom()
      bloom.inputImage = image
      bloom.intensity = Float(0.18 + amount * 0.48)
      bloom.radius = Float(8 + amount * 13)
      image = bloom.outputImage ?? image
      let controls = CIFilter.colorControls()
      controls.inputImage = image
      controls.saturation = 1.08
      controls.contrast = 0.96
      image = controls.outputImage ?? image

    case "film":
      let effect = CIFilter.photoEffectInstant()
      effect.inputImage = image
      image = effect.outputImage ?? image
      let vignette = CIFilter.vignette()
      vignette.inputImage = image
      vignette.intensity = Float(0.25 + amount * 0.55)
      vignette.radius = 1.8
      image = vignette.outputImage ?? image

    case "chrome":
      let effect = CIFilter.photoEffectChrome()
      effect.inputImage = image
      image = effect.outputImage ?? image
      let controls = CIFilter.colorControls()
      controls.inputImage = image
      controls.saturation = Float(1.05 + amount * 0.15)
      image = controls.outputImage ?? image

    case "noir":
      let effect = CIFilter.photoEffectNoir()
      effect.inputImage = image
      image = effect.outputImage ?? image

    case "fade":
      let effect = CIFilter.photoEffectFade()
      effect.inputImage = image
      image = effect.outputImage ?? image
      let controls = CIFilter.colorControls()
      controls.inputImage = image
      controls.saturation = 0.82
      controls.brightness = Float(0.025 * amount)
      image = controls.outputImage ?? image

    case "vivid":
      let controls = CIFilter.colorControls()
      controls.inputImage = image
      controls.saturation = Float(1.15 + amount * 0.45)
      controls.contrast = Float(1.05 + amount * 0.10)
      image = controls.outputImage ?? image
      let sharpen = CIFilter.sharpenLuminance()
      sharpen.inputImage = image
      sharpen.sharpness = Float(0.2 + amount * 0.45)
      image = sharpen.outputImage ?? image

    default:
      break
    }

    guard let cgImage = context.createCGImage(image, from: image.extent) else {
      throw NSError(domain: "PosePopAR", code: 21, userInfo: [NSLocalizedDescriptionKey: "Filter tidak dapat dirender."])
    }
    let outputURL = FileManager.default.temporaryDirectory.appendingPathComponent("posepop-filter-\(UUID().uuidString).jpg")
    guard let data = UIImage(cgImage: cgImage).jpegData(compressionQuality: 0.94) else {
      throw NSError(domain: "PosePopAR", code: 22, userInfo: [NSLocalizedDescriptionKey: "Gagal mengekspor foto hasil filter."])
    }
    try data.write(to: outputURL, options: .atomic)
    return outputURL.absoluteString
  }
}
