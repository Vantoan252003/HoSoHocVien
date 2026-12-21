// Pure text transforms for CSKH daily tasks (no DOM), unit-tested in Node.
// After Pancake expands a quick reply into the composer we adjust it like web Hồ sơ does:
// fill a blank date, keep the first paragraph and replace the rest (expiry branch A/B when a new course
// exists, 11/12), and switch the honorific.

import { buildStartLessonMessage, buildWelcomeMessage } from "../sales/templates.js";

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// "các em", "những em", "trẻ em", "chị em", "em bé" are not addressed to this one student ⇒ left alone.
// Replace "anh/chị/em" and standalone "em"/"Em" with the student's honorific (e.g. "chị").
// One pass, so a custom name is never replaced inside itself.
const HONORIFIC_PATTERN =
  /anh\/chị\/em|(?<!\p{L})(?<!(?<!\p{L})(?:[Cc]ác|[Nn]hững|[Tt]rẻ|[Cc]hị|[Aa]nh) )[Ee]m(?!\p{L}| bé(?!\p{L}))/gu;

export function adjustHonorific(text, honorific) {
  return text.replace(HONORIFIC_PATTERN, (word, offset) => {
    const startsSentence = word === "Em" || (word !== "em" && /(^|\n|[.!?] )$/.test(text.slice(0, offset)));
    return startsSentence ? capitalize(honorific) : honorific;
  });
}

// Step fields: sua = [find, replace], doan = replacement for everything after the first paragraph, xung = honorific.
export function applyStepEdits(text, step) {
  let result = text;
  if (step.sua && result.includes(step.sua[0])) result = result.replace(step.sua[0], step.sua[1]);
  if (step.doan) result = `${result.split(/\n\s*\n/)[0].trimEnd()}\n\n${step.doan}`;
  if (step.xung) result = adjustHonorific(result, step.xung);
  return result;
}

export const stepNeedsEdits = (step) => Boolean(step.xung || step.sua || step.doan);

// What the person must change by hand when the machine could not apply the edits above.
export function describeManualEdits(step) {
  const edits = [];
  if (step.xung) edits.push(step.xung === "em" ? "đổi “anh/chị/em” thành “em”" : `đổi “em” (hoặc “anh/chị/em”) thành “${step.xung}”`);
  if (step.sua) edits.push(`sửa “${step.sua[0].trim()}” thành “${step.sua[1].trim()}”`);
  if (step.doan) edits.push(`giữ đoạn đầu, thay phần dưới bằng: “${step.doan}”`);
  return `Trước khi gửi nhớ ${edits.join("; ")}.`;
}

// Literal text to fill for a step, or null when the step is a Pancake quick reply (`sc`).
// `packageCode`: the task's package; 15/12 thầy: the welcome has the reservation paragraph only when the package allows it.
export function getStepText(step, packageCode) {
  if (step.t) return step.t;
  if (step.mau === "gtl1") return buildWelcomeMessage(step.bd, step.kt, packageCode);
  if (step.mau === "gtl3") return buildStartLessonMessage(step.bai || 1);
  return null;
}

export function getStepLabel(step) {
  if (step.sc) return `/${step.sc}`;
  if (step.mau) return `/${step.mau}`;
  return "câu nhắc";
}
