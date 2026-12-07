// JXA: đọc chữ hoặc vẽ trang PDF bằng PDFKit của macOS (không cần cài thêm gì).
// osascript -l JavaScript pdf.js text <pdf> <out.txt>          → chữ mọi trang, ngăn bằng "=== TRANG n ==="
// osascript -l JavaScript pdf.js png <pdf> <trang 1-based> <out.png> [rộng]
ObjC.import("PDFKit"); ObjC.import("AppKit"); ObjC.import("Foundation");
function run(argv) {
  const [cmd, path] = argv;
  const doc = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(path));
  if (!doc || doc.isNil()) return "không mở được PDF";
  if (cmd === "text") {
    let s = "";
    for (let i = 0; i < doc.pageCount; i++) { const p = doc.pageAtIndex(i); const t = p.string; s += `=== TRANG ${i + 1} ===\n${t && !t.isNil() ? t.js : ""}\n`; }
    $(s).writeToFileAtomicallyEncodingError(argv[2], true, $.NSUTF8StringEncoding, null);
    return `${doc.pageCount} trang`;
  }
  if (cmd === "png") {
    const p = doc.pageAtIndex(Number(argv[2]) - 1); const w = Number(argv[4] || 1100);
    const box = p.boundsForBox($.kPDFDisplayBoxMediaBox);
    const h = Math.round(w * box.size.height / box.size.width);
    const img = p.thumbnailOfSizeForBox($.NSMakeSize(w, h), $.kPDFDisplayBoxMediaBox);
    const rep = $.NSBitmapImageRep.imageRepWithData(img.TIFFRepresentation);
    const png = rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $());
    png.writeToFileAtomically(argv[3], true);
    return `ok ${w}x${h}`;
  }
  return "lệnh lạ";
}
