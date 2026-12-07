import CoreText
import ExpoModulesCore
import UIKit

/// 알약 하나에 넣을 값. key는 파일 이름에도 쓰여서 JS가 영문 · 숫자 · '-'만으로 만듦
struct PillSpec: Record {
  @Field var key: String = ""
  @Field var text: String = ""
  @Field var fill: String = "#000000"
  @Field var textColor: String = "#ffffff"
}

/// 모든 알약이 같이 쓰는 모양 값(pt). 값이 바뀌면 version도 바꿔 예전 캐시 파일을 쓰지 않게 함
struct PillStyle: Record {
  @Field var version: String = "1"
  @Field var height: Double = 29
  @Field var padX: Double = 8
  @Field var border: Double = 1
  @Field var fontSize: Double = 13
  @Field var fontName: String = "Pretendard-Black"
}

/// 마커 알약 그림을 그려 캐시 폴더에 PNG로 저장하는 모듈. 지도 SDK 마커에 file:// 경로로 넘김
public final class MarkerRendererModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MarkerRenderer")

    // 알약 여러 개를 한 번에 그림. JS ↔ 네이티브 왕복을 줄이려고 묶어서 받음
    AsyncFunction("renderPills") { (specs: [PillSpec], style: PillStyle) throws -> [[String: Any]] in
      let scale = UIScreen.main.scale
      let directory = try Self.prepareDirectory(version: style.version, scale: scale)
      let font = Self.loadFont(name: style.fontName, size: style.fontSize)
      let digitTop = Self.digitTop(font: font)

      return try specs.map { spec in
        let fileURL = directory.appendingPathComponent("\(spec.key).png")
        let textWidth = Self.textWidth(spec.text, font: font)
        let width = (textWidth + (style.padX + style.border) * 2).rounded()
        let height = style.height

        // 같은 이름 파일이 이미 있으면(앞서 그렸거나 지난 실행에서 그림) 다시 그리지 않고 크기만 돌려줌
        if !FileManager.default.fileExists(atPath: fileURL.path) {
          let format = UIGraphicsImageRendererFormat()
          format.scale = scale
          format.opaque = false
          let renderer = UIGraphicsImageRenderer(size: CGSize(width: width, height: height), format: format)
          let data = renderer.pngData { _ in
            Self.drawPill(spec: spec, style: style, size: CGSize(width: width, height: height))
            // 숫자 0의 위 끝 ~ 기준선을 알약 세로 가운데에 맞춤 (generate-marker-images.py와 같은 기준)
            let baseline = (height + digitTop) / 2
            let left = (width - textWidth) / 2
            let attributes: [NSAttributedString.Key: Any] = [
              .font: font,
              .foregroundColor: Self.color(spec.textColor),
            ]
            // draw(at:)는 글줄 위 끝을 받으므로 기준선에서 ascender만큼 올림
            (spec.text as NSString).draw(at: CGPoint(x: left, y: baseline - font.ascender), withAttributes: attributes)
          }
          // 다른 호출과 겹쳐도 반쯤 쓴 파일을 읽지 않게 통째로 씀
          try data.write(to: fileURL, options: .atomic)
        }
        return ["key": spec.key, "uri": fileURL.absoluteString, "width": width, "height": height]
      }
    }
  }

  /// 캐시 폴더 caches/marker-pills/<version>@<배율>x를 만들고, 다른 버전 폴더는 지움
  private static func prepareDirectory(version: String, scale: CGFloat) throws -> URL {
    let root = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("marker-pills", isDirectory: true)
    let name = "\(version)@\(Int(scale))x"
    let directory = root.appendingPathComponent(name, isDirectory: true)
    // 처음이면 폴더를 만들고, 그때만 예전 버전 폴더를 정리함
    if !FileManager.default.fileExists(atPath: directory.path) {
      try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
      let olds = (try? FileManager.default.contentsOfDirectory(atPath: root.path)) ?? []
      for old in olds where old != name {
        try? FileManager.default.removeItem(at: root.appendingPathComponent(old))
      }
    }
    return directory
  }

  /// 글꼴을 이름으로 찾아 고정폭 숫자(tnum)를 켬. 앱에 글꼴이 없으면 시스템 가장 굵은 글꼴로 대신함
  private static func loadFont(name: String, size: Double) -> UIFont {
    let base = UIFont(name: name, size: size) ?? UIFont.systemFont(ofSize: size, weight: .black)
    // 숫자마다 폭이 달라 1/1과 4/4 알약 길이가 달라지지 않게, 0~9를 같은 폭 글리프로 바꿈
    let descriptor = base.fontDescriptor.addingAttributes([
      .featureSettings: [[
        UIFontDescriptor.FeatureKey.type: kNumberSpacingType,
        UIFontDescriptor.FeatureKey.selector: kMonospacedNumbersSelector,
      ]],
    ])
    return UIFont(descriptor: descriptor, size: size)
  }

  /// 숫자 0 글리프의 위 끝이 기준선에서 얼마나 위인지(pt)
  private static func digitTop(font: UIFont) -> Double {
    let ctFont = font as CTFont
    var characters: [UniChar] = Array("0".utf16)
    var glyphs = [CGGlyph](repeating: 0, count: characters.count)
    // 글리프를 못 찾으면 대문자 높이로 대신함
    guard CTFontGetGlyphsForCharacters(ctFont, &characters, &glyphs, characters.count) else {
      return font.capHeight
    }
    let rect = CTFontGetBoundingRectsForGlyphs(ctFont, .horizontal, &glyphs, nil, 1)
    return rect.maxY
  }

  /// 글자 폭(pt). 글자 간격 조정까지 반영된 실제 그릴 폭
  private static func textWidth(_ text: String, font: UIFont) -> Double {
    return (text as NSString).size(withAttributes: [.font: font]).width
  }

  /// 흰 알약 위에 테두리만큼 안쪽으로 색 알약을 겹쳐 그림
  private static func drawPill(spec: PillSpec, style: PillStyle, size: CGSize) {
    let outer = CGRect(origin: .zero, size: size)
    UIColor.white.setFill()
    UIBezierPath(roundedRect: outer, cornerRadius: size.height / 2).fill()
    let inner = outer.insetBy(dx: style.border, dy: style.border)
    color(spec.fill).setFill()
    UIBezierPath(roundedRect: inner, cornerRadius: inner.height / 2).fill()
  }

  /// '#rrggbb' 글자를 색으로. 형식이 틀리면 검정
  private static func color(_ hex: String) -> UIColor {
    let value = UInt32(hex.trimmingCharacters(in: CharacterSet(charactersIn: "#")), radix: 16) ?? 0
    return UIColor(
      red: CGFloat((value >> 16) & 0xff) / 255,
      green: CGFloat((value >> 8) & 0xff) / 255,
      blue: CGFloat(value & 0xff) / 255,
      alpha: 1
    )
  }
}
