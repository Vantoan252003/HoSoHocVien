// 03/12/2026 (DL-049): đọc PHỤ ĐỀ gắn sẵn trong hình của một clip Gallery bằng OCR của máy (Vision), không gửi gì ra ngoài.
// Biên dịch:  swiftc -O scripts/gallery/doc-phu-de.swift -o <chỗ tạm>/doc-phu-de
// Chạy:       doc-phu-de <clip.mov> <ra.txt> [bước giây = 0.5] [từ = 0.40] [đến = 0.96]
// Mỗi <bước> giây lấy một khung hình, chỉ đọc dải từ <từ> đến <đến> chiều cao (tính từ trên xuống), giữ chữ cỡ phụ đề.
// Ghi mỗi câu phụ đề một dòng "mm:ss<TAB>chữ"; câu trùng câu liền trước thì bỏ.
import Foundation
import AVFoundation
import Vision
import CoreGraphics

let a = CommandLine.arguments
guard a.count >= 3 else { FileHandle.standardError.write("thiếu tham số\n".data(using: .utf8)!); exit(2) }
let buoc = a.count > 3 ? Double(a[3]) ?? 0.5 : 0.5
let tu = a.count > 4 ? Double(a[4]) ?? 0.40 : 0.40
let den = a.count > 5 ? Double(a[5]) ?? 0.96 : 0.96

let asset = AVURLAsset(url: URL(fileURLWithPath: a[1]))
let dai = CMTimeGetSeconds(asset.duration)
guard dai.isFinite, dai > 0 else { FileHandle.standardError.write("không đọc được thời lượng\n".data(using: .utf8)!); exit(3) }
let gen = AVAssetImageGenerator(asset: asset)
gen.appliesPreferredTrackTransform = true
gen.maximumSize = CGSize(width: 900, height: 1600)
gen.requestedTimeToleranceBefore = CMTime(seconds: 0.2, preferredTimescale: 600)
gen.requestedTimeToleranceAfter = CMTime(seconds: 0.2, preferredTimescale: 600)

func chuan(_ s: String) -> String {
  return s.lowercased().folding(options: .diacriticInsensitive, locale: nil).components(separatedBy: CharacterSet.alphanumerics.inverted).filter { !$0.isEmpty }.joined(separator: " ")
}

var dong: [String] = []
var truoc = ""
var t = 0.0
var soKhung = 0
while t < dai {
  autoreleasepool {
    if let img = try? gen.copyCGImage(at: CMTime(seconds: t, preferredTimescale: 600), actualTime: nil) {
      soKhung += 1
      let W = CGFloat(img.width), H = CGFloat(img.height)
      if let dai2 = img.cropping(to: CGRect(x: 0, y: H * CGFloat(tu), width: W, height: H * CGFloat(den - tu))) {
        let req = VNRecognizeTextRequest()
        req.recognitionLevel = .accurate
        req.recognitionLanguages = ["vi-VT", "en-US"]
        req.usesLanguageCorrection = true
        try? VNImageRequestHandler(cgImage: dai2, options: [:]).perform([req])
        // chỉ giữ chữ cỡ phụ đề: cao ít nhất 2% khung hình đầy đủ, máy đọc đủ chắc
        let giu = (req.results ?? []).compactMap { o -> (CGFloat, String)? in
          guard let c = o.topCandidates(1).first, c.confidence >= 0.4 else { return nil }
          let cao = o.boundingBox.height * CGFloat(den - tu)
          guard cao >= 0.02, c.string.trimmingCharacters(in: .whitespaces).count >= 2 else { return nil }
          return (o.boundingBox.midY, c.string.trimmingCharacters(in: .whitespaces))
        }.sorted { $0.0 > $1.0 }.map { $0.1 }
        let chu = giu.joined(separator: " ")
        let k = chuan(chu)
        if !k.isEmpty && k != truoc {
          // phụ đề hiện dần từng chữ: câu mới chứa câu cũ thì thay câu cũ
          if !truoc.isEmpty && k.hasPrefix(truoc) && !dong.isEmpty { dong.removeLast() }
          if !(truoc.hasPrefix(k) && !truoc.isEmpty) {
            dong.append(String(format: "%02d:%02d\t%@", Int(t) / 60, Int(t) % 60, chu))
            truoc = k
          }
        }
      }
    }
  }
  t += buoc
}
let dau = String(format: "# dài %d:%02d · %d khung hình · %d câu phụ đề\n", Int(dai) / 60, Int(dai) % 60, soKhung, dong.count)
try (dau + dong.joined(separator: "\n") + "\n").write(toFile: a[2], atomically: true, encoding: .utf8)
print(dau, terminator: "")
