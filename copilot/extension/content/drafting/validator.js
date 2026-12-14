// Client-side formal draft validator (mirrors server/prompts.mjs rules so edits re-validate instantly).

import { getFollowUpDateInfo } from "../shared/dates.js";
import { escapeHtml } from "../shared/dom.js";
import { getPronounKind, getStudentPronoun, isCalledByPronoun } from "../shared/student-pronoun.js";

export const STEP_ORDER = ["chao", "khen", "che", "ly_do", "sua", "hen"];

export const STEP_LABELS = {
  chao: "Chào",
  khen: "Khen",
  che: "Chê",
  ly_do: "Lý do",
  sua: "Sửa",
  hen: "Hẹn",
};

export const GENERIC_PRAISE_PATTERN =
  /đi đúng hướng|giữ được nhịp (học|tập|luyện)|đáng (ghi nhận|quý|khen|trân trọng)|giữ được việc (tập|học)|có cố gắng|chịu khó|tinh thần (này|học|tập)|rất tốt|tốt lắm|giỏi|tuyệt vời|xuất sắc/;

const FILLER_PARTICLE_PATTERN =
  /(^|[^a-zà-ỹđ])(nè|nha|nhé|nhen|nhe|hen|đó|á|luôn|ạ|nghen)([^a-zà-ỹđ]|$)/;

const ELDER_HONORIFICS = ["chị", "anh", "cô", "chú", "bác", "mẹ", "ba"];

const FULL_WEEKDAY_WORDS = {
  "thứ 2": "thứ hai",
  "thứ 3": "thứ ba",
  "thứ 4": "thứ tư",
  "thứ 5": "thứ năm",
  "thứ 6": "thứ sáu",
  "thứ 7": "thứ bảy",
};

const CLIP_ORDINAL_PATTERNS = {
  1: "1|một|đầu|đầu tiên|thứ nhất|thứ 1",
  2: "2|hai|thứ hai|thứ 2|sau",
  3: "3|ba|thứ ba|thứ 3",
  4: "4|bốn|thứ tư|thứ 4",
  5: "5|năm|thứ năm|thứ 5",
  6: "6|sáu|thứ sáu|thứ 6",
};

export function checkStepOrder(steps) {
  const labeled = (Array.isArray(steps) ? steps : [])
    .map((step, index) => ({ step, index }))
    .filter((item) => STEP_ORDER.includes(item.step));

  if (!labeled.length) return null;

  let highest = labeled[0];
  for (const current of labeled) {
    if (STEP_ORDER.indexOf(current.step) < STEP_ORDER.indexOf(highest.step)) {
      return [
        false,
        `Sai thứ tự: bong bóng ${current.index + 1} (${STEP_LABELS[current.step]}) nằm sau bong bóng ${highest.index + 1} (${STEP_LABELS[highest.step]})`,
      ];
    }
    highest = current;
  }

  return [true, "Đúng thứ tự Chào → Khen → Chê → Lý do → Sửa → Hẹn"];
}

export function checkUnconfirmedOldErrors(bubbles, oldErrors, hasTeacherPraise = false) {
  if (!Array.isArray(oldErrors)) return null;

  const FIXED_VERB_PATTERN =
    /(sửa|fix|chỉnh|khắc phục) (được|đc|dc|đúng|xong|rồi)|đã (sửa|fix|hết|ổn|đúng)|hết (rồi|hẳn)|ko còn|không còn/;
  const PREVIOUS_REF_PATTERN =
    /lần trước|video trước|clip trước|hôm trước|phiên trước|bữa trước|thầy (đã )?(dặn|nhắc)/;
  const ERROR_MENTION_PATTERN =
    /lỗi|chỗ sai|chỗ cũ|chỗ (lần|hôm|bữa) trước|vấn đề|tật|(sửa|fix|chỉnh|khắc phục) (được|đc|dc|đúng|xong|rồi)|đã (sửa|fix|khắc phục)/;

  const unconfirmed = oldErrors.filter((err) => err && err.ten && err.tt !== "het");
  const hasAnyResolved = oldErrors.some((err) => err?.tt === "het");

  const extractKeywords = (errorName) => {
    const lower = String(errorName).toLowerCase();
    const notes = lower.match(/(đô|rê|mi|fa|sol|la|si)\s?[#b]/g) || [];
    const measures = lower.match(/ô\s?\d+(\s?[-–]\s?\d+)?/g) || [];
    return [...new Set([...notes, ...measures])].map((token) => token.replace(/\s+/g, " "));
  };

  for (const [index, bubble] of bubbles.entries()) {
    const text = String(bubble).toLowerCase();
    if (!FIXED_VERB_PATTERN.test(text)) continue;

    for (const err of unconfirmed) {
      if (extractKeywords(err.ten).some((keyword) => text.includes(keyword))) {
        const statusHint = err.tt === "con" ? "bấm Còn" : "chưa bấm Hết";
        return [
          false,
          `Bong bóng ${index + 1} nói lỗi cũ “${err.ten}” đã sửa, nhưng thầy ${statusHint}`,
        ];
      }
    }

    if (
      PREVIOUS_REF_PATTERN.test(text) &&
      ERROR_MENTION_PATTERN.test(text) &&
      !hasAnyResolved &&
      !hasTeacherPraise
    ) {
      return [
        false,
        `Bong bóng ${index + 1} khen lỗi lần trước đã sửa, nhưng thầy chưa xác nhận`,
      ];
    }
  }

  return [true, "Không tự khen lỗi cũ đã sửa"];
}

export function findStretchedWord(text) {
  return (
    String(text || "")
      .replace(/https?:\/\/\S+/g, " ")
      .split(/[^\p{L}]+/u)
      .find(
        (word) =>
          !/^[IVX]+$/.test(word) &&
          /([a-jl-z])\1{2,}/.test(
            word
              .toLowerCase()
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, ""),
          ),
      ) || null
  );
}

function mentionsClipIndex(lowerText, clipIndex, totalClips) {
  const ordinal = `${CLIP_ORDINAL_PATTERNS[clipIndex] || clipIndex}${clipIndex === totalClips ? "|cuối" : ""}`;
  return new RegExp(`(clip|video|bài)( số)? (${ordinal})([^a-zà-ỹđ0-9]|$)`).test(
    String(lowerText).toLowerCase(),
  );
}

function collectTeamVocabularyIssues(lowerText) {
  const suggestions = [
    ...[...lowerText.matchAll(/(^|[^a-zà-ỹđ])làm (lại|tiếp|bài|đoạn|thêm|xong|hết|\d+)/g)].map(
      (match) => `“làm ${match[2]}” → “tập ${match[2]}”`,
    ),
    ...(/nộp bài/.test(lowerText) ? ["“nộp bài” → “trả bài”"] : []),
    ...(/máy đếm nhịp/.test(lowerText) ? ["“máy đếm nhịp” → “metronome”"] : []),
    ...(/đoạn nhạc số/.test(lowerText) ? ["“đoạn nhạc số…” → “ô nhịp…”"] : []),
    ...(/(đúng|chuẩn) (hết )?cao độ/.test(lowerText) ? ["“đúng cao độ” → “đúng nốt”"] : []),
    ...(/(^|[^a-zà-ỹđ0-9])q8([^a-zà-ỹđ0-9]|$)/.test(lowerText) ? ["“Q8” → “quãng 8”"] : []),
    ...(/(^|[^a-zà-ỹđ])n?heng+([^a-zà-ỹđ]|$)/.test(lowerText) ? ["“heng” → “hen”"] : []),
    ...(/(^|[^a-zà-ỹđ])(ngó|nghía)([^a-zà-ỹđ]|$)/.test(lowerText) ? ["“ngó / nghía” → “xem”"] : []),
    ...(/(^|[^a-zà-ỹđ])tám (chuyện|chút|nhẹ|xíu|tí|một chút|về bài|với (em|thầy|mình|chị|anh))|(^|[^a-zà-ỹđ])(ngồi|cùng|để) tám([^a-zà-ỹđ]|$)|buôn chuyện|chém gió/.test(lowerText)
      ? ["“tám / buôn chuyện / chém gió” → “trao đổi”"]
      : []),
  ];
  return [...new Set(suggestions)];
}

export function validateDraft(
  bubbles,
  card,
  followUpDays,
  {
    variant = "A",
    teacherNotes = "",
    steps = null,
    oldErrors = null,
    hasTeacherPraise = false,
    tone = null,
    greetingCheck = null,
    clipNotes = null,
    allowedLinks = null,
    usesRealPhrases = false,
  } = {},
) {
  const pairs = bubbles
    .map((text, index) => [String(text).trim(), Array.isArray(steps) ? steps[index] : null])
    .filter(([text]) => text);
  const nonEmptyBubbles = pairs.map(([text]) => text);

  const rawJoined = nonEmptyBubbles.join(" ");
  const textWithoutLinks = rawJoined.toLowerCase().replace(/https?:\/\/\S+/g, " ");
  const results = [];

  // 1. Honorific check
  const savedPronoun = getStudentPronoun(card);
  const pronoun = savedPronoun.toLowerCase();
  const pronounKind = getPronounKind(card);
  if (pronoun && pronoun !== "chưa") {
    results.push([isCalledByPronoun(textWithoutLinks, pronoun), `Gọi đúng “${savedPronoun}”`]);
  }
  if (variant === "T" && ["chị", "anh", "cô", "chú", "bác"].includes(pronounKind)) {
    results.push([
      !/(^|[^a-zà-ỹđ])em(?! bé)([^a-zà-ỹđ]|$)/.test(textWithoutLinks),
      `Học viên gọi là “${savedPronoun}”: nháp không được gọi “em”`,
    ]);
  }

  // 2. Follow-up date mention
  const followUp = getFollowUpDateInfo(Number(followUpDays) || 3);
  const weekdayWord = FULL_WEEKDAY_WORDS[followUp.weekday];
  const shortWeekdayPattern = new RegExp(
    `(^|[^a-zà-ỹđ0-9])${followUp.weekday === "Chủ nhật" ? "cn" : `t${followUp.weekday.slice(-1)}`}([^a-zà-ỹđ0-9]|$)`,
  );
  const hasFollowUpMention =
    textWithoutLinks.includes(followUp.dayMonth) ||
    textWithoutLinks.includes(followUp.weekday.toLowerCase()) ||
    Boolean(weekdayWord && textWithoutLinks.includes(weekdayWord)) ||
    (followUp.weekday === "Chủ nhật" && textWithoutLinks.includes("chủ nhật")) ||
    shortWeekdayPattern.test(textWithoutLinks);
  results.push([hasFollowUpMention, `Có hẹn ${followUp.weekday} ${followUp.dayMonth}`]);

  // 3. No invented rep counts / BPM
  const lowerNotes = String(teacherNotes).toLowerCase();
  const noteNumbers = new Set(lowerNotes.match(/\d+/g) || []);
  const hasInventedNumbers =
    [...textWithoutLinks.matchAll(/(?<!\d)(\d+)\s*lần/g)].some(
      ([, num]) => Number(num) >= 20 && !noteNumbers.has(num),
    ) ||
    (/bpm/.test(textWithoutLinks) && !/bpm/.test(lowerNotes));
  results.push([!hasInventedNumbers, "Không bịa số lần tập, tốc độ"]);

  // 4. Authority boundaries
  results.push([
    !/video riêng|quay riêng|tặng|miễn phí|bảo đảm|chắc chắn sẽ hết|thầy hứa/.test(textWithoutLinks),
    "Không hứa vượt thẩm quyền",
  ]);

  // 5. Team vocabulary rules
  const vocabularyIssues = collectTeamVocabularyIssues(textWithoutLinks);
  results.push([
    !vocabularyIssues.length,
    vocabularyIssues.length
      ? `Đổi từ: ${vocabularyIssues.join("; ")}`
      : "Dùng từ của đội (tập, trả bài…)",
  ]);

  // 6. Bubble count limits (variant A: 2–9 since 22/11, same as the running server's kiemTra)
  const galleryLinkCount = variant === "T" ? (allowedLinks || []).length : 0;
  const [minBubbles, maxBubbles] =
    variant === "A" ? [2, 9] : variant === "T" ? [3, 12 + galleryLinkCount] : [3, 10];
  results.push([
    nonEmptyBubbles.length >= minBubbles && nonEmptyBubbles.length <= maxBubbles,
    `Từ ${minBubbles} đến ${maxBubbles} bong bóng`,
  ]);

  // 7. Conversational fillers & "ạ" rule for newer voice variants
  if (["C+", "S", "T"].includes(variant)) {
    const fillerCount = nonEmptyBubbles.filter((b) =>
      FILLER_PARTICLE_PATTERN.test(String(b).toLowerCase()),
    ).length;
    if (!usesRealPhrases) {
      const ok = fillerCount * 2 >= nonEmptyBubbles.length;
      results.push([
        ok,
        `Từ đệm (nè, nha, nhen…) ở ${fillerCount}/${nonEmptyBubbles.length} bong bóng${ok ? "" : ", cần từ một nửa"}`,
      ]);
    }
    if (pronoun === "em") {
      results.push([
        !/(^|[^a-zà-ỹđ])ạ([^a-zà-ỹđ]|$)/.test(textWithoutLinks),
        "Học viên xưng em: không dùng “ạ”",
      ]);
    }
  }

  // 8. Six-step pedagogical order
  const stepOrderResult = Array.isArray(steps)
    ? checkStepOrder(pairs.map(([, step]) => step))
    : null;
  if (stepOrderResult) results.push(stepOrderResult);

  // 9. Variant-T specific guards
  if (variant === "T") {
    if (
      Array.isArray(steps) &&
      !hasTeacherPraise &&
      !(oldErrors || []).some((err) => err.tt === "het")
    ) {
      const genericMatch = pairs
        .filter(([, step]) => step === "khen")
        .map(([text]) => text.toLowerCase().match(GENERIC_PRAISE_PATTERN)?.[0])
        .find(Boolean);
      results.push([
        !genericMatch,
        genericMatch
          ? `Khen chung chung (“${genericMatch}”) khi thầy chưa bấm điểm tốt nào: bấm điểm tốt hoặc bỏ câu này`
          : "Không khen chung chung khi thầy chưa bấm điểm tốt",
      ]);
    }

    const oldErrorCheck = checkUnconfirmedOldErrors(nonEmptyBubbles, oldErrors, hasTeacherPraise);
    if (oldErrorCheck) results.push(oldErrorCheck);

    if (tone === "lich_su" || tone === "cang") {
      results.push([
        !/(^|[^a-zà-ỹđ])(kk+|haha+|hihi+)([^a-zà-ỹđ]|$)|:\)\)/.test(textWithoutLinks),
        `Giọng ${tone === "cang" ? "nghiêm" : "lịch sự"}: không “kkk”, không đùa`,
      ]);
    }

    if (greetingCheck?.loai === "tin_kem") {
      results.push([
        Boolean(greetingCheck.khop),
        greetingCheck.khop
          ? "Câu chào đáp đúng tin nhắn học viên gửi kèm"
          : "Câu chào trích điều không có trong tin nhắn học viên gửi kèm: thầy soát lại",
      ]);
    }
    if (greetingCheck?.loai === "binh_thuong" && greetingCheck.kemKhac) {
      results.push([
        false,
        "Học viên có nhắn kèm điều khác bình thường nhưng câu chào chưa đáp lại: thầy soát lại",
      ]);
    }

    if (ELDER_HONORIFICS.includes(pronounKind)) {
      const stretched = findStretchedWord(rawJoined);
      results.push([
        !stretched,
        `Học viên gọi là “${savedPronoun}”: không kéo dài chữ${stretched ? ` (“${stretched}”)` : ""}`,
      ]);
    }

    if (Array.isArray(clipNotes) && clipNotes.length >= 2) {
      const notedIndexes = clipNotes
        .map((note, idx) => (String(note || "").trim() ? idx + 1 : 0))
        .filter(Boolean);
      const missingIndexes = notedIndexes.filter(
        (idx) => !mentionsClipIndex(textWithoutLinks, idx, clipNotes.length),
      );
      if (notedIndexes.length) {
        results.push([
          !missingIndexes.length,
          missingIndexes.length
            ? `Học viên gửi ${clipNotes.length} clip: nháp chưa có câu ghi nhận riêng cho clip ${missingIndexes.join(", ")}`
            : `Có ghi nhận riêng cho từng clip thầy ghi (${notedIndexes.length}/${clipNotes.length} clip)`,
        ]);
      }
    }

    const allowedSet = new Set(allowedLinks || []);
    const unauthorizedLinks = [
      ...new Set(rawJoined.match(/https?:\/\/[^\s)]+/g) || []),
    ].filter((url) => !allowedSet.has(url.replace(/[.,;]+$/, "")));

    if (unauthorizedLinks.length || allowedSet.size) {
      results.push([
        !unauthorizedLinks.length,
        unauthorizedLinks.length
          ? `Nháp có link không phải clip thầy chọn trong Gallery: ${unauthorizedLinks[0].slice(0, 60)}`
          : `Link clip đúng là clip thầy chọn trong Gallery (${allowedSet.size})`,
      ]);
    }
  }

  return results;
}

export function validateSessionOutput(session) {
  const output = session.out;
  return validateDraft(output.bubbles, session.data?.card, output.hen, {
    variant: output.ban,
    teacherNotes: output.ghiChuGV,
    steps: output.buoc,
    oldErrors: output.loiCu,
    hasTeacherPraise: output.coKhen,
    tone: output.giong?.muc,
    greetingCheck: output.chao,
    clipNotes: output.clipGhi,
    allowedLinks: output.linkDuoc,
    usesRealPhrases: output.cauThat,
  });
}

export function renderValidationReport(checks) {
  const failures = checks.filter(([passed]) => !passed);
  const tooltip = checks
    .map(([passed, label]) => `${passed ? "✓ " : "✗ "}${label}`)
    .join("\n");

  return `<span class="${failures.length ? "is-fail" : "is-ok"}" title="${escapeHtml(tooltip)}"><b>Kiểm hình thức ${checks.length - failures.length}/${checks.length}</b></span>${failures
    .map(([, label]) => `<span class="is-fail">✗ ${escapeHtml(label)}</span>`)
    .join("")}<span class="muted">Chưa kiểm cảm xúc, rõ bệnh – rõ thuốc. Thầy tự rà trước khi gửi.</span>`;
}
