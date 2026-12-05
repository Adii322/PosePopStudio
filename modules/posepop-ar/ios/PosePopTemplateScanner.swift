import Foundation
import UIKit
import CoreGraphics

/// Detects enclosed transparent or near-white areas in a frame PNG/JPG.
/// The detected areas become photo apertures; the processed frame is returned
/// with those areas transparent so photographs can be composited underneath.
public enum PosePopTemplateScanner {
  public static func analyze(uri: String) throws -> [String: Any] {
    let sourceURL: URL
    if let parsed = URL(string: uri), parsed.isFileURL {
      sourceURL = parsed
    } else {
      sourceURL = URL(fileURLWithPath: uri)
    }

    guard let source = UIImage(contentsOfFile: sourceURL.path) else {
      throw NSError(domain: "PosePopTemplate", code: 1, userInfo: [NSLocalizedDescriptionKey: "Gambar bingkai tidak dapat dibuka."])
    }

    let sourceSize = source.size
    guard sourceSize.width > 0, sourceSize.height > 0 else {
      throw NSError(domain: "PosePopTemplate", code: 2, userInfo: [NSLocalizedDescriptionKey: "Ukuran gambar bingkai tidak valid."])
    }

    let maxDimension: CGFloat = 1200
    let scale = min(1, maxDimension / max(sourceSize.width, sourceSize.height))
    let renderSize = CGSize(width: max(1, floor(sourceSize.width * scale)), height: max(1, floor(sourceSize.height * scale)))
    let format = UIGraphicsImageRendererFormat.default()
    format.scale = 1
    format.opaque = false
    let normalized = UIGraphicsImageRenderer(size: renderSize, format: format).image { _ in
      source.draw(in: CGRect(origin: .zero, size: renderSize))
    }

    guard let cgImage = normalized.cgImage else {
      throw NSError(domain: "PosePopTemplate", code: 3, userInfo: [NSLocalizedDescriptionKey: "Gagal menyiapkan gambar bingkai."])
    }

    let width = cgImage.width
    let height = cgImage.height
    let pixelCount = width * height
    var rgba = [UInt8](repeating: 0, count: pixelCount * 4)
    let colorSpace = CGColorSpaceCreateDeviceRGB()
    let bitmapInfo = CGBitmapInfo.byteOrder32Big.rawValue | CGImageAlphaInfo.premultipliedLast.rawValue
    let renderedPixels = rgba.withUnsafeMutableBytes { buffer -> Bool in
      guard let baseAddress = buffer.baseAddress,
            let context = CGContext(data: baseAddress, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4, space: colorSpace, bitmapInfo: bitmapInfo) else {
        return false
      }
      context.translateBy(x: 0, y: CGFloat(height))
      context.scaleBy(x: 1, y: -1)
      context.draw(cgImage, in: CGRect(x: 0, y: 0, width: width, height: height))
      return true
    }
    guard renderedPixels else {
      throw NSError(domain: "PosePopTemplate", code: 4, userInfo: [NSLocalizedDescriptionKey: "Gagal membaca piksel bingkai."])
    }

    var candidate = [UInt8](repeating: 0, count: pixelCount)
    for index in 0..<pixelCount {
      let offset = index * 4
      let r = rgba[offset]
      let g = rgba[offset + 1]
      let b = rgba[offset + 2]
      let a = rgba[offset + 3]
      let transparent = a < 36
      let whiteCutout = a > 230 && r > 242 && g > 242 && b > 242 && max(r, max(g, b)) - min(r, min(g, b)) < 24
      candidate[index] = (transparent || whiteCutout) ? 1 : 0
    }

    // Flood-fill candidate pixels connected to the outer image boundary.
    // Those pixels are background, not photo apertures.
    var outside = [UInt8](repeating: 0, count: pixelCount)
    var queue = [Int]()
    queue.reserveCapacity(width * 8 + height * 8)
    func enqueueIfCandidate(_ index: Int) {
      if candidate[index] == 1 && outside[index] == 0 {
        outside[index] = 1
        queue.append(index)
      }
    }
    for x in 0..<width {
      enqueueIfCandidate(x)
      enqueueIfCandidate((height - 1) * width + x)
    }
    for y in 0..<height {
      enqueueIfCandidate(y * width)
      enqueueIfCandidate(y * width + width - 1)
    }
    var queueIndex = 0
    while queueIndex < queue.count {
      let index = queue[queueIndex]
      queueIndex += 1
      let x = index % width
      let y = index / width
      if x > 0 { enqueueIfCandidate(index - 1) }
      if x + 1 < width { enqueueIfCandidate(index + 1) }
      if y > 0 { enqueueIfCandidate(index - width) }
      if y + 1 < height { enqueueIfCandidate(index + width) }
    }

    // Find enclosed connected components. Tiny decorations/holes are ignored.
    var visited = outside
    var slots = [[String: Double]]()
    var slotPixels = [Int]()
    let minimumArea = max(500, pixelCount / 420)
    for start in 0..<pixelCount {
      if candidate[start] == 0 || visited[start] == 1 { continue }
      var component = [Int]()
      component.reserveCapacity(4096)
      var componentQueue = [start]
      visited[start] = 1
      var cursor = 0
      var minX = width
      var minY = height
      var maxX = 0
      var maxY = 0
      while cursor < componentQueue.count {
        let index = componentQueue[cursor]
        cursor += 1
        component.append(index)
        let x = index % width
        let y = index / width
        minX = min(minX, x); minY = min(minY, y)
        maxX = max(maxX, x); maxY = max(maxY, y)
        let neighbors = [x > 0 ? index - 1 : -1, x + 1 < width ? index + 1 : -1, y > 0 ? index - width : -1, y + 1 < height ? index + width : -1]
        for next in neighbors where next >= 0 {
          if candidate[next] == 1 && visited[next] == 0 {
            visited[next] = 1
            componentQueue.append(next)
          }
        }
      }
      let boxWidth = maxX - minX + 1
      let boxHeight = maxY - minY + 1
      let aspect = Double(boxWidth) / Double(max(1, boxHeight))
      guard component.count >= minimumArea,
            boxWidth >= Int(Double(width) * 0.075),
            boxHeight >= Int(Double(height) * 0.045),
            aspect > 0.12, aspect < 3.8 else { continue }
      slots.append([
        "x": Double(minX) / Double(width),
        "y": Double(minY) / Double(height),
        "width": Double(boxWidth) / Double(width),
        "height": Double(boxHeight) / Double(height)
      ])
      slotPixels.append(contentsOf: component)
    }

    slots.sort {
      if abs(($0["y"] ?? 0) - ($1["y"] ?? 0)) > 0.012 { return ($0["y"] ?? 0) < ($1["y"] ?? 0) }
      return ($0["x"] ?? 0) < ($1["x"] ?? 0)
    }
    guard !slots.isEmpty else {
      throw NSError(domain: "PosePopTemplate", code: 5, userInfo: [NSLocalizedDescriptionKey: "Tidak ditemukan area frame transparan/putih yang tertutup. Gunakan PNG dengan bagian dalam setiap frame transparan, atau JPG dengan area frame putih polos dan tertutup."])
    }
    if slots.count > 12 { slots = Array(slots.prefix(12)) }

    // Turn the detected white/transparency apertures into transparent pixels.
    for index in slotPixels {
      let offset = index * 4
      rgba[offset + 3] = 0
    }

    let outputData = Data(rgba)
    guard let provider = CGDataProvider(data: outputData as CFData),
          let outputCG = CGImage(
            width: width,
            height: height,
            bitsPerComponent: 8,
            bitsPerPixel: 32,
            bytesPerRow: width * 4,
            space: colorSpace,
            bitmapInfo: CGBitmapInfo(rawValue: bitmapInfo),
            provider: provider,
            decode: nil,
            shouldInterpolate: true,
            intent: .defaultIntent
          ) else {
      throw NSError(domain: "PosePopTemplate", code: 6, userInfo: [NSLocalizedDescriptionKey: "Gagal membuat file bingkai transparan."])
    }

    let outputDirectory = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("posepop/custom-frames", isDirectory: true)
    try FileManager.default.createDirectory(at: outputDirectory, withIntermediateDirectories: true)
    let outputURL = outputDirectory.appendingPathComponent("posepop-frame-\(UUID().uuidString).png")
    guard let png = UIImage(cgImage: outputCG).pngData() else {
      throw NSError(domain: "PosePopTemplate", code: 7, userInfo: [NSLocalizedDescriptionKey: "Gagal menyimpan bingkai PNG."])
    }
    try png.write(to: outputURL, options: .atomic)

    return [
      "frameUri": outputURL.absoluteString,
      "width": width,
      "height": height,
      "slots": slots,
      "slotCount": slots.count
    ]
  }
}
