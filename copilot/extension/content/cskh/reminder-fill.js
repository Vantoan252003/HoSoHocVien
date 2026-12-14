// Fill one homework-reminder shortcut, then switch "em" to the pronoun saved in the student profile (13/12).
// 14/12: when the word could not be switched (slow network, shortcut list not shown…) the result is an error,
// so the card says so and never reports the sentence as ready.
import { fillQuickReplyShortcut } from "../shared/pancake-dom.js";
import { fillAndRewriteShortcut } from "./quick-reply-fill.js";
import { adjustHonorific } from "./quick-reply-text.js";
import { getShortcut, pronounToApply } from "./reminder-rules.js";

// `page` is replaced by a fake one in tests.
export async function fillReminderTemplate(row, work, page) {
  const pronoun = pronounToApply(row, work.s, work.k);
  const shortcut = getShortcut(work);
  if (!pronoun) return (page?.fill || fillQuickReplyShortcut)(shortcut, row.conv);
  const result = await fillAndRewriteShortcut(shortcut, row.conv, (text) => adjustHonorific(text, pronoun), page);
  if (!result.chuaDoi) return result;
  return { loi: `${result.chuaDoi} Nhớ đổi “em” thành “${pronoun}” trước khi gửi, gửi xong bấm Đã nhắc.` };
}
