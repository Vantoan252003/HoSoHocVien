// Đọc chữ trong ảnh chụp Pancake NGAY TRÊN MÁY (Vision của macOS), không gửi ảnh đi đâu.
// Dùng: osascript -l JavaScript ocr-anh.js <ảnh vào> <file json ra>
// Mỗi dòng chữ: vị trí (0..1, gốc trên-trái) + màu nền ngay sát mép trái/phải để đoán bong bóng của ai.
ObjC.import('Vision'); ObjC.import('AppKit'); ObjC.import('Foundation');
function mau(rep, x, y) {
  const W = rep.pixelsWide, H = rep.pixelsHigh;
  x = Math.max(0, Math.min(W - 1, Math.round(x))); y = Math.max(0, Math.min(H - 1, Math.round(y)));
  const c = rep.colorAtXY(x, y).colorUsingColorSpace($.NSColorSpace.deviceRGBColorSpace);
  return [Math.round(c.redComponent * 255), Math.round(c.greenComponent * 255), Math.round(c.blueComponent * 255)];
}
function run(argv) {
  const url = $.NSURL.fileURLWithPath(argv[0]);
  const rep = $.NSBitmapImageRep.imageRepWithData($.NSData.dataWithContentsOfURL(url));
  const W = rep.pixelsWide, H = rep.pixelsHigh;
  const req = $.VNRecognizeTextRequest.alloc.init;
  req.recognitionLevel = 0; req.usesLanguageCorrection = true; req.recognitionLanguages = $(["vi-VT"]);
  const h = $.VNImageRequestHandler.alloc.initWithURLOptions(url, $({}));
  h.performRequestsError($([req]), null);
  const res = req.results, dong = [];
  for (let i = 0; i < res.count; i++) {
    const o = res.objectAtIndex(i), b = o.boundingBox, cand = o.topCandidates(1).objectAtIndex(0);
    const x0 = b.origin.x, x1 = b.origin.x + b.size.width, y0 = 1 - b.origin.y - b.size.height, y1 = 1 - b.origin.y;
    const ym = (y0 + y1) / 2 * H;
    dong.push({ text: cand.string.js, conf: +cand.confidence.toFixed(2), x0: +x0.toFixed(3), x1: +x1.toFixed(3), y0: +y0.toFixed(3), y1: +y1.toFixed(3),
      nenTrai: mau(rep, x0 * W - 8, ym), nenPhai: mau(rep, x1 * W + 8, ym) });
  }
  const out = { anh: argv[0].split('/').slice(-2).join('/'), rong: W, cao: H, dong };
  $(JSON.stringify(out)).writeToFileAtomicallyEncodingError(argv[1], true, $.NSUTF8StringEncoding, null);
  return dong.length + " dòng";
}
