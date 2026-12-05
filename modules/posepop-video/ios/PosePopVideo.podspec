Pod::Spec.new do |s|
  s.name = 'PosePopVideo'
  s.version = '1.0.0'
  s.summary = 'PosePopStudio native video module'
  s.description = 'Native video rendering module for PosePopStudio'
  s.license = { :type => 'Proprietary' }
  s.author = 'PosePopStudio'
  s.homepage = 'https://docs.expo.dev/modules/'
  s.source = { :git => 'https://github.com/expo/expo.git' }

  s.platforms = { :ios => '16.4' }
  s.swift_version = '6.0'
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.frameworks = [
    'AVFoundation',
    'CoreGraphics',
    'CoreVideo',
    'UIKit'
  ]

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES'
  }

  s.source_files = '**/*.{h,m,mm,swift,hpp,cpp}'
end