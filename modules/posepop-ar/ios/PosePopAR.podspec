Pod::Spec.new do |s|
  s.name = 'PosePopAR'
  s.version = '1.0.0'
  s.summary = 'PosePopStudio native AR module'
  s.description = 'Native ARKit and image processing module for PosePopStudio'
  s.license = { :type => 'Proprietary' }
  s.author = 'PosePopStudio'
  s.homepage = 'https://docs.expo.dev/modules/'
  s.source = { :git => 'https://github.com/expo/expo.git' }

  s.platforms = { :ios => '16.4' }
  # Keep this pod in Swift 5 language mode for compatibility with the
  # current ARKit / SceneKit delegate implementations under newer Xcode SDKs.
  s.swift_version = '5.0'
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.frameworks = [
    'ARKit',
    'SceneKit',
    'Vision',
    'ImageIO',
    'CoreImage',
    'CoreGraphics',
    'UIKit'
  ]

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES'
  }

  s.source_files = '**/*.{h,m,mm,swift,hpp,cpp}'
end
