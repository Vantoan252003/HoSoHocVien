// Fill a Pancake shortcut, then rewrite the expanded text (pronoun, date, own paragraph). Shared by homework
// reminders and "Việc hôm nay" (14/12). Only edits the composer of the right frame; the person presses Send.
// Result: { loi } nothing was filled · { mau } as fillQuickReplyShortcut, text ready ·
// { chuaDoi } the text is NOT rewritten (reason in Vietnamese) ⇒ the caller must say so, never show it as ready.
import {
  fillQuickReplyShortcut,
  getReplyComposer,
  isFrameShowingConversation,
  replaceReplyComposerText,
  sleep,
} from "../shared/pancake-dom.js";

const STEP_MS = 200;
const WAIT_STEPS = 50; // 10 s for Pancake to swap "/nt12" for the saved text

const composerPage = {
  fill: fillQuickReplyShortcut,
  isRightFrame: isFrameShowingConversation,
  read: () => getReplyComposer()?.value || "",
  write: (conversationId, text) => replaceReplyComposerText(conversationId, () => text),
  wait: () => sleep(STEP_MS),
};

// `page` is replaced by a fake one in tests.
export async function fillAndRewriteShortcut(shortcut, conversationId, rewrite, page = composerPage) {
  const result = await page.fill(shortcut, conversationId);
  if (result.loi) return result;
  if (!result.mau) return { chuaDoi: `Pancake chưa hiện phím tắt /${shortcut}: gõ lại /${shortcut} rồi chọn mẫu.` };

  for (let attempt = 0; attempt < WAIT_STEPS; attempt++) {
    await page.wait();
    if (!page.isRightFrame(conversationId)) return { chuaDoi: "Hội thoại vừa chuyển khi câu chưa kịp đổi chữ." };
    const text = page.read();
    if (!text || text.startsWith("/")) continue;
    const wanted = rewrite(text);
    page.write(conversationId, wanted);
    await page.wait();
    // Pancake may redraw its own text over ours ⇒ go round again until the rewritten text stays.
    if (page.isRightFrame(conversationId) && page.read() === wanted) return result;
  }
  return { chuaDoi: `Máy chưa đổi được chữ trong câu /${shortcut}.` };
}
