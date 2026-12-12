// Pure text transforms for CSKH daily tasks (no DOM), unit-tested in Node.
// After Pancake expands a quick reply into the composer we adjust it like web Hồ sơ does:
// fill a blank date, keep the first paragraph and replace the rest (expiry branch A/B when a new course
// exists, 11/12), and switch the honorific.

import { buildStartLessonMessage, buildWelcomeMessage } from "../sales/templates.js";

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// Replace "anh/chị/em" and standalone "em"/"Em" with the student's honorific (e.g. "chị").
export function adjustHonorific(text, honorific) {
  return text
    .replace(/(\n|[.!?] )?(anh\/chị\/em)/g, (match, before) => (before || "") + (before ? capitalize(honorific) : honorific))
    .replace(/(^|[^\p{L}])(em|Em)(?=[^\p{L}]|$)/gu, (match, before, word) => before + (word === "Em" ? capitalize(honorific) : honorific));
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

// Literal text to fill for a step, or null when the step is a Pancake quick reply (`sc`).
export function getStepText(step) {
  if (step.t) return step.t;
  if (step.mau === "gtl1") return buildWelcomeMessage(step.bd, step.kt);
  if (step.mau === "gtl3") return buildStartLessonMessage(step.bai || 1);
  return null;
}

export function getStepLabel(step) {
  if (step.sc) return `/${step.sc}`;
  if (step.mau) return `/${step.mau}`;
  return "câu nhắc";
}
