// 30/11: đổi PDF phiếu đánh giá thành ảnh PNG từng trang (để gửi Messenger). Dùng PDFKit có sẵn của macOS, không cần cài gì.
// osascript -l JavaScript pdf-ra-anh.js <file.pdf> <tiền tố ra> [tỉ lệ]  ⇒  <tiền tố>-1.png, -2.png …
ObjC.import('Quartz'); ObjC.import('AppKit');
function run(argv) {
  const [pdf, outPre, scale] = [argv[0], argv[1], Number(argv[2] || 2)];
  const doc = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(pdf));
  const n = doc.pageCount; const ra = [];
  for (let i = 0; i < n; i++) {
    const page = doc.pageAtIndex(i), b = page.boundsForBox($.kPDFDisplayBoxMediaBox);
    const w = Math.round(b.size.width * scale), h = Math.round(b.size.height * scale);
    const rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(null, w, h, 8, 4, true, false, $.NSDeviceRGBColorSpace, 0, 0);
    $.NSGraphicsContext.saveGraphicsState;
    const ctx = $.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep);
    $.NSGraphicsContext.setCurrentContext(ctx);
    $.NSColor.whiteColor.set; $.NSRectFill($.NSMakeRect(0, 0, w, h));
    const cg = ctx.CGContext; $.CGContextScaleCTM(cg, scale, scale);
    page.drawWithBoxToContext($.kPDFDisplayBoxMediaBox, cg);
    $.NSGraphicsContext.restoreGraphicsState;
    const data = rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $());
    const f = outPre + '-' + (i + 1) + '.png'; data.writeToFileAtomically(f, true); ra.push(f);
  }
  return ra.join('\n');
}
