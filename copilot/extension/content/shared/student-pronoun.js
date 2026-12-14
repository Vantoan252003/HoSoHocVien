// How to address the student. 13/12 thầy: ONE source, the pronoun saved in the student profile (web Hồ sơ);
// teachers change it there. The server puts it on the card as xung_ho { goi: "Bom", tuHoSo: true, cap: "Bom – thầy" }.
// Profile empty ⇒ no `goi`, and `cap` is still the server's guess ("chị – thầy").

// Full word as saved ("chị Liên", "sư cô"), never cut at the first space. Guess ⇒ first word of `cap`.
export function getStudentPronoun(card) {
  const saved = String(card?.xung_ho?.goi || "").trim();
  return saved || String(card?.xung_ho?.cap || "").split(/[ –-]/)[0];
}

// First word, for rules by kind of address ("chị Liên" follows the "chị" rules, "Bom" follows none).
export const getPronounKind = (card) => getStudentPronoun(card).split(/[ –-]/)[0].toLowerCase();

export const isPronounFromProfile = (card) => Boolean(card?.xung_ho?.tuHoSo && card.xung_ho.goi);

// Same letters rule as the draft validator; text must already be lower case.
export function isCalledByPronoun(text, pronoun) {
  const word = pronoun.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-zà-ỹđ])(${word === "em" ? "em|e" : word})([^a-zà-ỹđ]|$)`).test(text);
}
