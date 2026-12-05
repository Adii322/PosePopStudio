import ExpoModulesCore
import AVFoundation
import CoreGraphics
import CoreVideo
import Foundation
import UIKit

public final class PosePopVideoModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PosePopVideo")

    AsyncFunction("renderVideo") { (photos: [[String: Any]], options: [String: Any]) throws -> [String: Any] in
      try PosePopVideoRenderer.render(photos: photos, options: options)
    }
  }
}

private enum PosePopVideoError: LocalizedError {
  case noPhotos
  case invalidPhoto(String)
  case invalidOptions(String)
  case cannotCreateOutput
  case writerFailed(String)
  case audioFailed(String)
  case exportFailed(String)

  var errorDescription: String? {
    switch self {
    case .noPhotos:
      return "Tambahkan minimal satu foto sebelum membuat video."
    case .invalidPhoto(let uri):
      return "Foto tidak dapat dibaca: \(uri)"
    case .invalidOptions(let message):
      return message
    case .cannotCreateOutput:
      return "Folder ekspor video tidak dapat dibuat. Periksa ruang penyimpanan iPhone."
    case .writerFailed(let message):
      return "Proses render video gagal: \(message)"
    case .audioFailed(let message):
      return "Soundtrack tidak dapat digabungkan: \(message)"
    case .exportFailed(let message):
      return "Finalisasi MP4 gagal: \(message)"
    }
  }
}

private struct PosePopVideoClip {
  let image: UIImage
  let duration: Double
  let isEndCard: Bool
}

private enum PosePopVideoRenderer {
  static func render(photos: [[String: Any]], options: [String: Any]) throws -> [String: Any] {
    guard !photos.isEmpty else { throw PosePopVideoError.noPhotos }
    guard photos.count <= 20 else {
      throw PosePopVideoError.invalidOptions("Maksimal 20 foto untuk satu video. Kurangi jumlah foto lalu coba lagi.")
    }

    let width = max(480, (options["width"] as? Int ?? 1080) / 2 * 2)
    let height = max(480, (options["height"] as? Int ?? 1920) / 2 * 2)
    guard width <= 3840, height <= 3840, width * height <= 8_294_400 else {
      throw PosePopVideoError.invalidOptions("Resolusi video terlalu besar untuk ekspor yang aman. Pilih 1080p atau 4K standar.")
    }

    let fps = max(24, min(30, options["fps"] as? Int ?? 30))
    let rawPhotoDuration = options["photoDuration"] as? Double ?? 2.6
    let rawEndCardDuration = options["endCardDuration"] as? Double ?? 2.2
    let rawTransitionDuration = options["transitionDuration"] as? Double ?? 0.45
    let rawMotionAmount = options["motionAmount"] as? Double ?? 0.08
    guard rawPhotoDuration.isFinite, rawEndCardDuration.isFinite,
          rawTransitionDuration.isFinite, rawMotionAmount.isFinite else {
      throw PosePopVideoError.invalidOptions("Pengaturan video tidak valid. Periksa durasi dan efek sebelum ekspor.")
    }
    let photoDuration = max(1.0, min(8.0, rawPhotoDuration))
    let endCardDuration = max(1.0, min(6.0, rawEndCardDuration))
    let transitionDuration = max(0.0, min(1.0, rawTransitionDuration))
    let motionAmount = max(0.0, min(0.16, rawMotionAmount))

    var clips: [PosePopVideoClip] = []
    for entry in photos {
      guard let rawURI = entry["uri"] as? String, let image = loadImage(uri: rawURI) else {
        throw PosePopVideoError.invalidPhoto((entry["uri"] as? String) ?? "(URI kosong)")
      }
      clips.append(PosePopVideoClip(image: image, duration: photoDuration, isEndCard: false))
    }

    if let endCardURI = options["endCardUri"] as? String, !endCardURI.isEmpty {
      guard let endCardImage = loadImage(uri: endCardURI) else {
        throw PosePopVideoError.invalidPhoto("kartu penutup")
      }
      clips.append(PosePopVideoClip(image: endCardImage, duration: endCardDuration, isEndCard: true))
    }

    guard !clips.isEmpty else { throw PosePopVideoError.noPhotos }
    let requestedTransition = clips.count > 1 ? min(transitionDuration, min(photoDuration, endCardDuration) * 0.45) : 0
    let totalDurationEstimate = Double(clips.count) * photoDuration - Double(max(0, clips.count - 1)) * requestedTransition
    guard totalDurationEstimate.isFinite, totalDurationEstimate > 0, totalDurationEstimate <= 180 else {
      throw PosePopVideoError.invalidOptions("Durasi video terlalu panjang. Maksimal durasi ekspor adalah 3 menit.")
    }

    let safeTransition = clips.count > 1 ? min(transitionDuration, min(photoDuration, endCardDuration) * 0.45) : 0
    var starts: [Double] = [0]
    if clips.count > 1 {
      for index in 1..<clips.count {
        starts.append(starts[index - 1] + clips[index - 1].duration - safeTransition)
      }
    }
    let totalDuration = (starts.last ?? 0) + (clips.last?.duration ?? photoDuration)

    let folder = try exportFolder()
    let token = UUID().uuidString.lowercased()
    let silentURL = folder.appendingPathComponent("posepop-\(token)-silent.mp4")
    let finalURL = folder.appendingPathComponent("posepop-video-\(token).mp4")

    do {
      try writeVideo(
        clips: clips,
        starts: starts,
        duration: totalDuration,
        transitionDuration: safeTransition,
        motionAmount: motionAmount,
        width: width,
        height: height,
        fps: fps,
        outputURL: silentURL
      )
    } catch {
      try? FileManager.default.removeItem(at: silentURL)
      throw error
    }

    if let music = options["music"] as? [String: Any],
       let musicURI = music["uri"] as? String,
       !musicURI.isEmpty {
      do {
        try mergeAudio(videoURL: silentURL, outputURL: finalURL, music: music, totalDuration: totalDuration)
        try? FileManager.default.removeItem(at: silentURL)
      } catch {
        try? FileManager.default.removeItem(at: silentURL)
        try? FileManager.default.removeItem(at: finalURL)
        throw error
      }
    } else {
      do {
        if FileManager.default.fileExists(atPath: finalURL.path) {
          try FileManager.default.removeItem(at: finalURL)
        }
        try FileManager.default.moveItem(at: silentURL, to: finalURL)
      } catch {
        throw PosePopVideoError.cannotCreateOutput
      }
    }

    guard let attributes = try? FileManager.default.attributesOfItem(atPath: finalURL.path),
          let fileSize = attributes[.size] as? NSNumber,
          fileSize.int64Value > 0 else {
      try? FileManager.default.removeItem(at: finalURL)
      throw PosePopVideoError.cannotCreateOutput
    }

    return [
      "uri": finalURL.absoluteString,
      "duration": totalDuration,
      "width": width,
      "height": height
    ]
  }

  private static func exportFolder() throws -> URL {
    let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first!
    let folder = documents.appendingPathComponent("posepop/exports", isDirectory: true)
    do {
      try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      return folder
    } catch {
      throw PosePopVideoError.cannotCreateOutput
    }
  }

  private static func fileURL(from uri: String) -> URL {
    if let url = URL(string: uri), url.isFileURL { return url }
    return URL(fileURLWithPath: uri)
  }

  private static func loadImage(uri: String) -> UIImage? {
    let url = fileURL(from: uri)
    return UIImage(contentsOfFile: url.path)
  }

  private static func writeVideo(
    clips: [PosePopVideoClip],
    starts: [Double],
    duration: Double,
    transitionDuration: Double,
    motionAmount: Double,
    width: Int,
    height: Int,
    fps: Int,
    outputURL: URL
  ) throws {
    try? FileManager.default.removeItem(at: outputURL)

    let writer: AVAssetWriter
    do {
      writer = try AVAssetWriter(outputURL: outputURL, fileType: .mp4)
    } catch {
      throw PosePopVideoError.writerFailed(error.localizedDescription)
    }
    writer.shouldOptimizeForNetworkUse = true

    let bitRate = width * height * 5
    let videoSettings: [String: Any] = [
      AVVideoCodecKey: AVVideoCodecType.h264,
      AVVideoWidthKey: width,
      AVVideoHeightKey: height,
      AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: bitRate,
        AVVideoMaxKeyFrameIntervalKey: fps * 2,
        AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
        AVVideoAllowFrameReorderingKey: false
      ]
    ]
    let input = AVAssetWriterInput(mediaType: .video, outputSettings: videoSettings)
    input.expectsMediaDataInRealTime = false
    input.transform = .identity

    let pixelAttributes: [String: Any] = [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
      kCVPixelBufferWidthKey as String: width,
      kCVPixelBufferHeightKey as String: height,
      kCVPixelBufferCGImageCompatibilityKey as String: true,
      kCVPixelBufferCGBitmapContextCompatibilityKey as String: true,
      kCVPixelBufferIOSurfacePropertiesKey as String: [:]
    ]
    let adaptor = AVAssetWriterInputPixelBufferAdaptor(
      assetWriterInput: input,
      sourcePixelBufferAttributes: pixelAttributes
    )

    guard writer.canAdd(input) else {
      throw PosePopVideoError.writerFailed("Konfigurasi encoder H.264 tidak didukung perangkat.")
    }
    writer.add(input)
    guard writer.startWriting() else {
      throw PosePopVideoError.writerFailed(writer.error?.localizedDescription ?? "Tidak dapat memulai encoder.")
    }
    writer.startSession(atSourceTime: .zero)

    let frameCount = max(1, Int(ceil(duration * Double(fps))))
    let rendererFormat = UIGraphicsImageRendererFormat()
    rendererFormat.scale = 1
    rendererFormat.opaque = true
    let renderer = UIGraphicsImageRenderer(size: CGSize(width: width, height: height), format: rendererFormat)

    do {
      for frameIndex in 0..<frameCount {
        try autoreleasepool {
        while !input.isReadyForMoreMediaData {
          guard writer.status == .writing else {
            throw PosePopVideoError.writerFailed(writer.error?.localizedDescription ?? "Encoder berhenti sebelum semua frame selesai.")
          }
          Thread.sleep(forTimeInterval: 0.003)
        }

        let seconds = Double(frameIndex) / Double(fps)
        let frame = renderFrame(
          at: seconds,
          clips: clips,
          starts: starts,
          transitionDuration: transitionDuration,
          motionAmount: motionAmount,
          renderer: renderer,
          width: width,
          height: height
        )

        guard let cgImage = frame.cgImage,
              let pool = adaptor.pixelBufferPool else {
          throw PosePopVideoError.writerFailed("Buffer frame video tidak tersedia.")
        }

        var optionalBuffer: CVPixelBuffer?
        let status = CVPixelBufferPoolCreatePixelBuffer(kCFAllocatorDefault, pool, &optionalBuffer)
        guard status == kCVReturnSuccess, let pixelBuffer = optionalBuffer else {
          throw PosePopVideoError.writerFailed("Memori frame video tidak cukup. Coba resolusi 1080p.")
        }

        CVPixelBufferLockBaseAddress(pixelBuffer, [])
        guard let baseAddress = CVPixelBufferGetBaseAddress(pixelBuffer) else {
          CVPixelBufferUnlockBaseAddress(pixelBuffer, [])
          throw PosePopVideoError.writerFailed("Alamat memori frame video tidak tersedia.")
        }
        let bytesPerRow = CVPixelBufferGetBytesPerRow(pixelBuffer)
        let bitmapInfo = CGBitmapInfo.byteOrder32Little.union(CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedFirst.rawValue))
        guard let pixelContext = CGContext(
          data: baseAddress,
          width: width,
          height: height,
          bitsPerComponent: 8,
          bytesPerRow: bytesPerRow,
          space: CGColorSpaceCreateDeviceRGB(),
          bitmapInfo: bitmapInfo.rawValue
        ) else {
          CVPixelBufferUnlockBaseAddress(pixelBuffer, [])
          throw PosePopVideoError.writerFailed("Context gambar untuk frame video tidak dapat dibuat.")
        }
        pixelContext.translateBy(x: 0, y: CGFloat(height))
        pixelContext.scaleBy(x: 1, y: -1)
        pixelContext.draw(cgImage, in: CGRect(x: 0, y: 0, width: width, height: height))
        CVPixelBufferUnlockBaseAddress(pixelBuffer, [])

        let presentationTime = CMTime(value: Int64(frameIndex), timescale: Int32(fps))
        guard adaptor.append(pixelBuffer, withPresentationTime: presentationTime) else {
          throw PosePopVideoError.writerFailed(writer.error?.localizedDescription ?? "Frame tidak dapat ditulis.")
        }
        }
      }
    } catch {
      writer.cancelWriting()
      throw error
    }

    input.markAsFinished()
    let semaphore = DispatchSemaphore(value: 0)
    writer.finishWriting { semaphore.signal() }
    semaphore.wait()
    guard writer.status == .completed else {
      throw PosePopVideoError.writerFailed(writer.error?.localizedDescription ?? "File video tidak selesai ditulis.")
    }
  }

  private static func renderFrame(
    at time: Double,
    clips: [PosePopVideoClip],
    starts: [Double],
    transitionDuration: Double,
    motionAmount: Double,
    renderer: UIGraphicsImageRenderer,
    width: Int,
    height: Int
  ) -> UIImage {
    var currentIndex = 0
    for index in starts.indices {
      if starts[index] <= time { currentIndex = index } else { break }
    }

    return renderer.image { context in
      UIColor.black.setFill()
      context.cgContext.fill(CGRect(x: 0, y: 0, width: width, height: height))

      if transitionDuration > 0, currentIndex > 0 {
        let previousIndex = currentIndex - 1
        let overlapStart = starts[currentIndex]
        let previousEnd = starts[previousIndex] + clips[previousIndex].duration
        if time < previousEnd {
          let transitionProgress = min(1, max(0, (time - overlapStart) / transitionDuration))
          let previousProgress = min(1, max(0, (time - starts[previousIndex]) / clips[previousIndex].duration))
          let currentProgress = min(1, max(0, (time - starts[currentIndex]) / clips[currentIndex].duration))
          drawClip(
            clips[previousIndex],
            in: context,
            width: width,
            height: height,
            progress: previousProgress,
            motionAmount: motionAmount,
            index: previousIndex,
            alpha: 1 - transitionProgress
          )
          drawClip(
            clips[currentIndex],
            in: context,
            width: width,
            height: height,
            progress: currentProgress,
            motionAmount: motionAmount,
            index: currentIndex,
            alpha: transitionProgress
          )
        } else {
          let localTime = max(0, time - starts[currentIndex])
          let progress = min(1, localTime / max(0.001, clips[currentIndex].duration))
          drawClip(clips[currentIndex], in: context, width: width, height: height, progress: progress, motionAmount: motionAmount, index: currentIndex, alpha: 1)
        }
      } else {
        let localTime = max(0, time - starts[currentIndex])
        let progress = min(1, localTime / max(0.001, clips[currentIndex].duration))
        drawClip(clips[currentIndex], in: context, width: width, height: height, progress: progress, motionAmount: motionAmount, index: currentIndex, alpha: 1)
      }
    }
  }

  private static func drawClip(
    _ clip: PosePopVideoClip,
    in context: UIGraphicsImageRendererContext,
    width: Int,
    height: Int,
    progress: Double,
    motionAmount: Double,
    index: Int,
    alpha: Double
  ) {
    let imageSize = clip.image.size
    guard imageSize.width > 0, imageSize.height > 0 else { return }

    let scale: CGFloat
    if clip.isEndCard {
      scale = min(CGFloat(width) / imageSize.width, CGFloat(height) / imageSize.height)
    } else {
      let baseScale = max(CGFloat(width) / imageSize.width, CGFloat(height) / imageSize.height)
      scale = baseScale * CGFloat(1 + motionAmount * progress)
    }

    let drawWidth = imageSize.width * scale
    let drawHeight = imageSize.height * scale
    let direction: CGFloat = index.isMultiple(of: 2) ? 1 : -1
    let travelX = clip.isEndCard ? 0 : CGFloat(motionAmount * 0.35 * Double(width)) * CGFloat(progress) * direction
    let travelY = clip.isEndCard ? 0 : CGFloat(motionAmount * 0.2 * Double(height)) * CGFloat(progress) * -direction
    let originX = (CGFloat(width) - drawWidth) / 2 + travelX
    let originY = (CGFloat(height) - drawHeight) / 2 + travelY

    context.cgContext.saveGState()
    context.cgContext.setAlpha(alpha)
    clip.image.draw(in: CGRect(x: originX, y: originY, width: drawWidth, height: drawHeight))
    context.cgContext.restoreGState()
  }

  private static func mergeAudio(videoURL: URL, outputURL: URL, music: [String: Any], totalDuration: Double) throws {
    guard let rawMusicURI = music["uri"] as? String else { return }
    let audioURL = fileURL(from: rawMusicURI)
    guard FileManager.default.fileExists(atPath: audioURL.path) else {
      throw PosePopVideoError.audioFailed("File audio tidak ditemukan di penyimpanan aplikasi.")
    }

    let videoAsset = AVURLAsset(url: videoURL)
    let audioAsset = AVURLAsset(url: audioURL)
    guard let sourceVideoTrack = videoAsset.tracks(withMediaType: .video).first,
          let sourceAudioTrack = audioAsset.tracks(withMediaType: .audio).first else {
      throw PosePopVideoError.audioFailed("Track video atau audio tidak tersedia.")
    }

    let composition = AVMutableComposition()
    guard let targetVideoTrack = composition.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid) else {
      throw PosePopVideoError.audioFailed("Track video gabungan tidak dapat dibuat.")
    }
    do {
      try targetVideoTrack.insertTimeRange(
        CMTimeRange(start: .zero, duration: videoAsset.duration),
        of: sourceVideoTrack,
        at: .zero
      )
    } catch {
      throw PosePopVideoError.audioFailed(error.localizedDescription)
    }

    guard let targetAudioTrack = composition.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) else {
      throw PosePopVideoError.audioFailed("Track audio gabungan tidak dapat dibuat.")
    }

    let sourceDuration = audioAsset.duration.seconds
    guard sourceDuration.isFinite, sourceDuration > 0 else {
      throw PosePopVideoError.audioFailed("Durasi file audio tidak dapat dibaca.")
    }
    let rawTrimStart = music["trimStart"] as? Double ?? 0
    let rawTrimEnd = music["trimEnd"] as? Double ?? sourceDuration
    guard rawTrimStart.isFinite, rawTrimEnd.isFinite else {
      throw PosePopVideoError.audioFailed("Pengaturan trim audio tidak valid.")
    }
    let trimStart = max(0, rawTrimStart)
    let requestedEnd = rawTrimEnd
    let trimEnd = min(sourceDuration, max(trimStart, requestedEnd))
    let clipDuration = trimEnd - trimStart
    guard trimStart < sourceDuration, clipDuration > 0.05 else {
      throw PosePopVideoError.audioFailed("Rentang trim audio terlalu pendek atau tidak valid.")
    }

    var cursor = 0.0
    do {
      while cursor < totalDuration - 0.001 {
        let segmentDuration = min(clipDuration, totalDuration - cursor)
        let sourceRange = CMTimeRange(
          start: CMTime(seconds: trimStart, preferredTimescale: 600),
          duration: CMTime(seconds: segmentDuration, preferredTimescale: 600)
        )
        try targetAudioTrack.insertTimeRange(
          sourceRange,
          of: sourceAudioTrack,
          at: CMTime(seconds: cursor, preferredTimescale: 600)
        )
        cursor += segmentDuration
      }
    } catch {
      throw PosePopVideoError.audioFailed(error.localizedDescription)
    }

    let volume = Float(max(0, min(1, music["volume"] as? Double ?? 1)))
    let fadeIn = max(0, music["fadeIn"] as? Double ?? 0)
    let fadeOut = max(0, music["fadeOut"] as? Double ?? 0)
    let parameters = AVMutableAudioMixInputParameters(track: targetAudioTrack)
    parameters.setVolume(volume, at: .zero)

    if fadeIn > 0 {
      let fadeDuration = min(fadeIn, totalDuration)
      parameters.setVolumeRamp(
        fromStartVolume: 0,
        toEndVolume: volume,
        timeRange: CMTimeRange(start: .zero, duration: CMTime(seconds: fadeDuration, preferredTimescale: 600))
      )
    }
    if fadeOut > 0 {
      let fadeDuration = min(fadeOut, totalDuration)
      let fadeStart = max(0, totalDuration - fadeDuration)
      parameters.setVolumeRamp(
        fromStartVolume: volume,
        toEndVolume: 0,
        timeRange: CMTimeRange(
          start: CMTime(seconds: fadeStart, preferredTimescale: 600),
          duration: CMTime(seconds: fadeDuration, preferredTimescale: 600)
        )
      )
    }
    let audioMix = AVMutableAudioMix()
    audioMix.inputParameters = [parameters]

    try? FileManager.default.removeItem(at: outputURL)
    guard let exporter = AVAssetExportSession(asset: composition, presetName: AVAssetExportPresetHighestQuality) else {
      throw PosePopVideoError.exportFailed("Sesi ekspor MP4 tidak dapat dibuat.")
    }
    guard exporter.supportedFileTypes.contains(.mp4) else {
      throw PosePopVideoError.exportFailed("Encoder perangkat tidak mendukung format MP4 untuk soundtrack ini.")
    }
    exporter.outputURL = outputURL
    exporter.outputFileType = .mp4
    exporter.shouldOptimizeForNetworkUse = true
    exporter.audioMix = audioMix

    let semaphore = DispatchSemaphore(value: 0)
    exporter.exportAsynchronously { semaphore.signal() }
    semaphore.wait()

    guard exporter.status == .completed else {
      try? FileManager.default.removeItem(at: outputURL)
      throw PosePopVideoError.exportFailed(exporter.error?.localizedDescription ?? "Status ekspor: \(exporter.status.rawValue)")
    }
  }
}
