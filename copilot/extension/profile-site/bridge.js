// Content script on web Hồ sơ học viên + Đăng ký ca (the app at localhost:3000) and the old static web (127.0.0.1:8765), 27/11–01/12.
// Classic script (not a module). It only relays:
//  - Pancake → Hồ sơ: one-time student data parked by the background worker (chuyen:<id>, deleted on read, 10 min max);
//  - Hồ sơ → Pancake panel: new course codes / student cards / pending code, through extension storage;
//  - Hồ sơ → local Copilot server: a few whitelisted API calls, with every field trimmed to a safe length.
// Message and storage names are shared with the Hồ sơ page and the Pancake panel: do not rename them.
/* global chrome */
(() => {
  const ONE_TIME_TTL_MS = 10 * 60e3;
  const CONVERSATION_PATTERN = /^\d+_\d+$/;
  const STUDENT_CODE_PATTERN = /^[A-Z]\d{5}$/;
  const DISCONNECTED = { loi: "Tiện ích mất kết nối, tải lại trang." };
  const RELOADED = { loi: "Tiện ích vừa cập nhật, F5 trang." };
  // 21/12: a fresh tab opened by the panel finds what to show under this key (background/config.js FRESH_TAB_KEY).
  const FRESH_TAB_KEY = "mo-web";
  const FRESH_TAB_TTL_MS = 60e3;
  const OTHER_APPS = /^\/(dang-ky-ca|giam-doc)(\/|$)/;

  const text = (value, max) => String(value ?? "").slice(0, max);
  const postToPage = (message) => window.postMessage(message, location.origin);
  // 21/12: the app may mount after this script runs; it says "hoi-tro-ly" once when it mounts, and then gets the
  // last message again. A page that was already listening never says it again, so nothing arrives twice.
  let waiting = null;
  const deliver = (message) => {
    waiting = message;
    postToPage(message);
  };
  const sendStudentData = (data) => deliver({ type: "tu-pancake", data });

  // Listen to messages the Hồ sơ page posts to itself (never from other frames).
  const onPageMessage = (type, handler) => {
    window.addEventListener("message", (event) => {
      if (event.source !== window || event.data?.type !== type) return;
      handler(event.data);
    });
  };

  // Forward one API call to the local server and post the answer back as `<type>-kq`.
  const relayApi = (replyType, requestId, path, body) => {
    try {
      chrome.runtime.sendMessage({ type: "api", path, method: "POST", body }, (result) =>
        postToPage({ type: replyType, id: requestId, kq: result || DISCONNECTED }),
      );
    } catch {
      postToPage({ type: replyType, id: requestId, kq: RELOADED });
    }
  };

  // Clean up hand-overs left behind.
  chrome.storage.local.get(null).then((all) => {
    const stale = Object.keys(all).filter(
      (key) => key.startsWith("chuyen:") && Date.now() - (all[key]?.luc || 0) > ONE_TIME_TTL_MS,
    );
    if (stale.length) chrome.storage.local.remove(stale);
  });

  // 28/11: Hồ sơ saved a profile that came from Pancake ⇒ new course code + note line for the Sales panel,
  // and the conversation's student card shows the new code right away.
  onPageMessage("ve-pancake", (data) => {
    if (!CONVERSATION_PATTERN.test(String(data.conv || ""))) return;
    chrome.storage.local.set({
      ["gc:" + data.conv]: { ma: text(data.ma, 20), ghiChu: text(data.ghiChu, 200), luc: Date.now() },
    });
    const codesKey = "thc:" + data.conv;
    const code = text(data.ma, 30);
    if (code) {
      chrome.storage.local.get(codesKey).then((stored) =>
        chrome.storage.local.set({ [codesKey]: [...new Set([...(stored[codesKey] || []), code])].slice(-6) }),
      );
    }
  });

  // 28/11: Hồ sơ saved a student's changes ⇒ store the new card, the Pancake panel redraws.
  onPageMessage("the-hv", (data) => {
    if (!data.k || typeof data.the !== "object") return;
    chrome.storage.local.set({
      ["the:" + text(data.k, 30)]: { the: data.the, ngay: Number(data.ngay) || 0, luc: Date.now() },
    });
  });

  // 30/11: "Tìm trên Pancake" for a course whose code is missing from the Pancake note ⇒ remembered 30 min;
  // the panel offers to type the code line (a person presses Enter).
  onPageMessage("cho-ma", (data) => {
    if (!STUDENT_CODE_PATTERN.test(String(data.ma || ""))) return;
    chrome.storage.local.set({
      "cho-ma": { ma: String(data.ma), ten: text(data.ten, 80), dong: text(data.dong, 200), luc: Date.now() },
    });
  });

  // 28/11: tell the page the extension is here; relay video-permission grants/removals to the server.
  const announce = () => postToPage({ type: "tro-ly-co" });
  announce();
  onPageMessage("hoi-tro-ly", () => {
    announce();
    if (waiting) postToPage(waiting);
    waiting = null;
  });
  onPageMessage("quyen-video", (data) => {
    if (typeof data.id !== "string" || typeof data.d !== "object") return;
    const request = data.d;
    relayApi("quyen-video-kq", data.id, "/api/quyen-video", {
      hanh: request.hanh,
      gmail: request.gmail,
      cu: request.cu,
      moi: request.moi,
      thuMuc: request.thuMuc,
      thu: request.thu !== false,
      ai: text(request.ai, 40),
    });
  });

  // 29/11–30/11: homework-reminder marks from web Hồ sơ (same list as the Pancake CSKH panel).
  const REMINDER_PATHS = ["danh-dau", "luat", "luot", "xem", "tay"];
  onPageMessage("nhac-tb", (data) => {
    if (typeof data.id !== "string" || !REMINDER_PATHS.includes(data.path) || typeof data.body !== "object") return;
    const body = data.body;
    let payload;
    if (data.path === "tay") {
      payload = { ma: text(body.ma, 20), k: text(body.k, 20), kq: body.kq, ai: text(body.ai, 40) };
    } else if (data.path === "luot") {
      payload = {
        ai: text(body.ai, 40),
        ds: (Array.isArray(body.ds) ? body.ds : []).slice(0, 400).map((item) => ({
          conv: String(item?.conv || ""),
          kieu: item?.kieu,
          s: item?.s,
          i: item?.i,
          k: item?.k,
          txt: text(item?.txt, 2000),
        })),
      };
    } else {
      // "xem" = last 5 messages, read-only.
      payload = {
        conv: String(body.conv || ""),
        kq: body.kq,
        loai: body.loai,
        s: body.s,
        i: body.i,
        ngay: body.ngay,
        den: body.den,
        lydo: text(body.lydo, 200),
        rieng: Boolean(body.rieng),
        ai: text(body.ai, 40),
        n: Number(body.n) || undefined,
      };
    }
    relayApi("nhac-tb-kq", data.id, data.path === "tay" ? "/api/nhac-tay" : "/api/nhac-tra-bai/" + data.path, payload);
  });

  // 01/12: e-mails to students who lost Messenger (server keeps the draft; a second approval sends it).
  const MAIL_PATHS = ["soan", "gui", "han"];
  onPageMessage("gui-thu", (data) => {
    if (typeof data.id !== "string" || !MAIL_PATHS.includes(data.path) || typeof data.body !== "object") return;
    const body = data.body;
    relayApi("gui-thu-kq", data.id, "/api/gui-thu/" + data.path, {
      conv: String(body.conv || ""),
      su: text(body.su, 200),
      body: text(body.body, 6000),
      id: text(body.id, 40),
      h: text(body.h, 40),
      ai: text(body.ai, 40),
    });
  });

  // 29/11: web Đăng ký ca (manager) asks the server to print one payslip PDF per teacher. Relay only.
  onPageMessage("phieu-luong", (data) => {
    if (typeof data.id !== "string" || typeof data.d !== "object") return;
    relayApi("phieu-luong-kq", data.id, "/api/phieu-luong", {
      thang: String(data.d.thang || ""),
      ds: (Array.isArray(data.d.ds) ? data.d.ds : [])
        .slice(0, 60)
        .map((item) => ({ ten: text(item?.ten, 60), html: String(item?.html || "") })),
    });
  });

  // 29/11: a profile was deleted (manager approved) ⇒ drop its card from the Pancake panel.
  onPageMessage("the-hv-xoa", (data) => {
    if (!STUDENT_CODE_PATTERN.test(String(data.k || ""))) return;
    const code = String(data.k);
    chrome.storage.local.get(null).then((all) => {
      chrome.storage.local.remove("the:" + code);
      for (const [key, value] of Object.entries(all)) {
        if (key.startsWith("thc:") && Array.isArray(value) && value.includes(code)) {
          chrome.storage.local.set({ [key]: value.filter((item) => item !== code) });
        }
      }
    });
  });

  // 29/11: Sales pressed "Chốt" ⇒ Hồ sơ saved silently and reports back; if it needs a check, bring Hồ sơ forward.
  onPageMessage("ho-so-tu-luu", (data) => {
    if (!CONVERSATION_PATTERN.test(String(data.conv || ""))) return;
    chrome.storage.local.set({ ["hsl:" + data.conv]: { ok: Boolean(data.ok), ly: text(data.ly, 200), luc: Date.now() } });
    if (!data.ok) {
      try {
        chrome.runtime.sendMessage({ type: "len-truoc" });
      } catch {
        // extension reloaded
      }
    }
  });

  // One-time hand-over: a fresh tab reads the id from the URL hash; an open tab gets it by message.
  let lastDelivered = null;
  const receive = (id) => {
    const key = "chuyen:" + id;
    chrome.storage.local.get(key).then((stored) => {
      const data = stored[key];
      chrome.storage.local.remove(key);
      if (!data || Date.now() - (data.luc || 0) > ONE_TIME_TTL_MS) {
        sendStudentData({ hetHan: true });
        return;
      }
      lastDelivered = data;
      sendStudentData(data);
    });
  };
  // The page was not ready yet ⇒ it asks again.
  onPageMessage("xin-tu-pancake", () => {
    if (lastDelivered) sendStudentData(lastDelivered);
  });
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "tu-pancake-moi" && /^[\w-]+$/.test(String(message.id || ""))) receive(message.id);
    if (message?.type === "xem-hv" && STUDENT_CODE_PATTERN.test(String(message.ma || ""))) {
      postToPage({ type: "xem-hv", ma: message.ma });
    }
  });

  const clearHash = () => history.replaceState(null, "", location.pathname + location.search);

  // 29/11: "open profile" from the Pancake card when no Hồ sơ tab was open ⇒ #xem=<code>.
  const viewMatch = /#xem=([A-Z]\d{5})/.exec(location.hash);
  if (viewMatch) {
    clearHash();
    deliver({ type: "xem-hv", ma: viewMatch[1] });
  }
  const handoverMatch = /#tu-pancake=([\w-]+)/.exec(location.hash);
  if (handoverMatch) {
    clearHash();
    receive(handoverMatch[1]);
  }

  // 21/12: a fresh Hồ sơ tab (localhost:3000) opened by the panel: what to show is parked in storage, read once.
  // Not on Đăng ký ca / Giám đốc, which share the port; not on the old 8765 web.
  if (!viewMatch && !handoverMatch && location.port === "3000" && !OTHER_APPS.test(location.pathname)) {
    chrome.storage.local.get(FRESH_TAB_KEY).then((stored) => {
      const pending = stored[FRESH_TAB_KEY];
      if (!pending) return;
      chrome.storage.local.remove(FRESH_TAB_KEY);
      if (Date.now() - (pending.luc || 0) > FRESH_TAB_TTL_MS) return;
      if (STUDENT_CODE_PATTERN.test(String(pending.xem || ""))) deliver({ type: "xem-hv", ma: pending.xem });
      else if (/^[\w-]+$/.test(String(pending.tu || ""))) receive(pending.tu);
    });
  }
})();
