// Read-only Pancake API poller executed inside a pinned pancake.vn/robots.txt tab
// so Chrome sends the active same-origin Pancake session cookies automatically.
// Strictly GET-only: never opens chats, marks read, sends messages, changes tags, or writes notes.
/* global chrome */

import { OPS_TAB_ID, requestOpsApi, sleep } from "./client.js";

const PANCAKE_ORIGIN = "https://pancake.vn";
const ROBOTS_URL = `${PANCAKE_ORIGIN}/robots.txt`;
const COOKIE_RULE_ID = 9101;
const TAB_FETCH_TIMEOUT_MS = 30_000;
const WORKER_COUNT = 3;
const BATCH_FLUSH_SIZE = 40;
const MAX_REREAD_CONVERSATIONS = 150;

let pinnedReaderTabId = null;

async function syncPancakeSessionCookies() {
  const cookies = await chrome.cookies.getAll({ url: `${PANCAKE_ORIGIN}/api/v1/` });
  if (!cookies.length) {
    return false;
  }

  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [COOKIE_RULE_ID],
    addRules: [
      {
        id: COOKIE_RULE_ID,
        priority: 1,
        action: {
          type: "modifyHeaders",
          requestHeaders: [
            {
              header: "cookie",
              operation: "set",
              value: cookies.map((c) => `${c.name}=${c.value}`).join("; "),
            },
          ],
        },
        condition: {
          urlFilter: "|https://pancake.vn/api/",
          initiatorDomains: [chrome.runtime.id],
          resourceTypes: ["xmlhttprequest", "other"],
        },
      },
    ],
  });
  return true;
}

async function getOrCreateReaderTab() {
  if (pinnedReaderTabId != null) {
    try {
      const existing = await chrome.tabs.get(pinnedReaderTabId);
      if (
        String(existing.url || "").startsWith(ROBOTS_URL) &&
        !existing.discarded &&
        existing.status === "complete"
      ) {
        return existing.id;
      }
    } catch {
      // Tab was closed; fall through to recreate it.
    }
  }

  const tabs = await chrome.tabs.query({ url: `${ROBOTS_URL}*` });
  let tab = tabs.find((candidate) => !candidate.discarded);

  if (!tab && tabs[0]) {
    await chrome.tabs.reload(tabs[0].id);
    tab = tabs[0];
  }
  if (!tab) {
    tab = await chrome.tabs.create({ url: ROBOTS_URL, active: false, pinned: true });
  }

  for (let i = 0; i < 40; i++) {
    const state = await chrome.tabs.get(tab.id);
    if (state.status === "complete") break;
    await sleep(500);
  }

  try {
    await chrome.tabs.update(tab.id, { autoDiscardable: false });
  } catch {
    // Optional flag; ignore if unsupported.
  }

  pinnedReaderTabId = tab.id;
  return tab.id;
}

async function fetchJsonInReaderTab(apiPath) {
  const tabId = await getOrCreateReaderTab();
  const execution = chrome.scripting.executeScript({
    target: { tabId },
    args: [PANCAKE_ORIGIN + apiPath],
    func: async (url) => {
      const response = await fetch(url, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });
      let payload = null;
      try {
        payload = await response.json();
      } catch {
        // Non-JSON response
      }
      return { status: response.status, payload };
    },
  });

  let result;
  try {
    result = await Promise.race([
      execution,
      sleep(TAB_FETCH_TIMEOUT_MS).then(() => null),
    ]);
  } catch (error) {
    pinnedReaderTabId = null;
    try {
      await chrome.tabs.reload(tabId);
    } catch {
      // Ignore reload failure
    }
    await sleep(3000);
    throw new Error(
      `Tab robots.txt lỗi, đã tải lại tab: ${String(error?.message || error).slice(0, 80)}`,
    );
  }

  if (!result) {
    pinnedReaderTabId = null;
    try {
      await chrome.tabs.reload(tabId);
    } catch {
      // Ignore reload failure
    }
    throw new Error("Tab robots.txt không phản hồi (đã tải lại tab)");
  }

  return result[0]?.result || { status: 0, payload: null };
}

async function getPancakeJson(apiPath) {
  for (let attempt = 0; attempt < 12; attempt++) {
    try {
      const { status, payload } = await fetchJsonInReaderTab(apiPath);
      if (status === 429) {
        await sleep(3000 * (attempt + 1));
        continue;
      }
      if (status !== 200) {
        throw new Error(`HTTP ${status}`);
      }
      if (!payload) {
        throw new Error("Pancake trả dữ liệu lạ");
      }

      await sleep(200);

      if (payload.success === false) {
        const message = String(payload.message || payload.error_code || "không rõ");
        if (/access_token|đăng nhập/i.test(message) && !/quyền hạn/i.test(message)) {
          throw Object.assign(new Error(`Chrome chưa đăng nhập Pancake: ${message}`), {
            fatal: true,
          });
        }
        throw new Error(`Pancake từ chối: ${message}`);
      }
      return payload;
    } catch (error) {
      if (error.fatal || attempt >= 3) {
        throw error;
      }
      await sleep(1500 * (attempt + 1));
    }
  }
  throw new Error("Pancake không phản hồi");
}

function serializeReadState(conversation) {
  const seenUsers = (conversation.recent_seen_users || []).map((user) => ({
    n: user.fb_name || user.name || user.user?.fb_name || user.user?.name || "",
    at: String(user.seen_at || user.updated_at || "").slice(0, 19),
  }));

  return {
    seen: Boolean(conversation.seen),
    unread: conversation.unread_count ?? 0,
    luc: new Date().toISOString().slice(0, 19),
    rsu: seenUsers,
  };
}

function extractMessageText(message) {
  let text = message.original_message;
  if (text == null) {
    text = String(message.message || "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }
  return String(text || "").trim().slice(0, 800);
}

function serializeNotes(rawNotes) {
  return (rawNotes || [])
    .filter((note) => !note.removed_at)
    .map((note) => ({
      at: note.created_at,
      by: note.created_by?.fb_name,
      x: String(note.message || "").slice(0, 300),
    }));
}

async function runPool(items, concurrency, handler) {
  let cursor = 0;
  const worker = async () => {
    while (cursor < items.length) {
      const item = items[cursor++];
      await handler(item);
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
}

async function collectUpdatedConversations(plan, errors) {
  const targets = [];
  const broadcastCutoffIso = new Date(Date.parse(`${plan.since}Z`) - 24 * 3600e3)
    .toISOString()
    .slice(0, 19);
  let skippedBroadcasts = 0;

  for (const pageId of plan.pages) {
    let currentCount = 0;
    let lastConversationId = "";
    let emptyPagesInRow = 0;
    const seenIds = new Set();

    try {
      for (let page = 0; page < 200; page++) {
        const query =
          `/api/v1/pages/${pageId}/conversations?current_count=${currentCount}` +
          (lastConversationId ? `&last_conversation_id=${lastConversationId}` : "");
        const response = await getPancakeJson(query);
        const list = response.conversations || [];
        if (!list.length) break;

        let matchedInPage = 0;
        for (const conversation of list) {
          if (seenIds.has(conversation.id)) continue;
          seenIds.add(conversation.id);
          if ((conversation.updated_at || "") < plan.since) continue;

          matchedInPage++;
          const lastCustomerAt = (conversation.last_customer_interactive_at || "").slice(0, 19);
          const sentByAdmin = Boolean(conversation.last_sent_by?.admin_name);

          // Skip conversations touched only by bulk broadcasts with no recent customer interaction.
          if (lastCustomerAt < broadcastCutoffIso && !sentByAdmin) {
            skippedBroadcasts++;
            continue;
          }

          const customerId = conversation.customers?.[0]?.id || "";
          targets.push({ pageId, conversation, customerId, customSince: null });
        }

        currentCount += list.length;
        lastConversationId = list[list.length - 1].id;

        if (!matchedInPage) {
          emptyPagesInRow++;
          if (emptyPagesInRow >= 2) break;
        } else {
          emptyPagesInRow = 0;
        }
      }
    } catch (error) {
      if (error.fatal) throw error;
      errors.push(`${pageId}: ${error.message}`);
    }
  }

  if (errors.length === plan.pages.length) {
    throw new Error(`Không đọc được danh sách hội thoại: ${errors.join("; ")}`);
  }

  return { targets, skippedBroadcasts };
}

async function fetchConversationMessages(target, defaultContextIso) {
  const { pageId, conversation, customerId, customSince } = target;
  const contextSince = customSince
    ? new Date(Date.parse(`${customSince}Z`) - 3600e3).toISOString().slice(0, 19)
    : defaultContextIso;

  let allMessages = [];
  let currentCount = 0;
  let notes = null;
  const maxPages = customSince ? 8 : 4;

  for (let page = 0; page < maxPages; page++) {
    const query =
      `/api/v1/pages/${pageId}/conversations/${conversation.id}/messages?customer_id=${customerId}` +
      (currentCount ? `&current_count=${currentCount}` : "");
    const response = await getPancakeJson(query);
    const messages = response.messages || [];
    if (notes == null) notes = response.notes || [];
    if (!messages.length) break;

    allMessages = messages.concat(allMessages);
    currentCount += messages.length;
    if (messages[0].inserted_at < contextSince || messages.length < 25) break;
  }

  const normalizedMessages = allMessages
    .filter((message) => message.inserted_at >= contextSince)
    .map((message) => {
      const isPageSender =
        message.from && (message.from.id == pageId || message.from.id == conversation.page_id);
      return {
        id: message.id,
        at: message.inserted_at,
        w: isPageSender ? message.from.admin_name || "PAGE?" : "HV",
        x: extractMessageText(message),
        a: (message.attachments || []).map((att) => att?.type).filter(Boolean),
      };
    });

  const studentName =
    conversation.from?.name || conversation.customers?.[0]?.name || "";

  return {
    pid: pageId,
    cid: conversation.id,
    cust: customerId,
    hv: studentName,
    tt: serializeReadState(conversation),
    msgs: normalizedMessages,
    notes: serializeNotes(notes),
  };
}

export async function pollPancakeConversations(plan) {
  if (!(await syncPancakeSessionCookies())) {
    throw Object.assign(
      new Error("Chrome chưa đăng nhập Pancake (không có cookie pancake.vn)"),
      { fatal: true },
    );
  }

  const startedAtMs = Date.now();
  const startedAtIso = new Date().toISOString().slice(0, 19);
  const errors = [];

  const { targets, skippedBroadcasts } = await collectUpdatedConversations(plan, errors);
  const defaultContextIso = new Date(Date.parse(`${plan.since}Z`) - 6 * 3600e3)
    .toISOString()
    .slice(0, 19);

  let pendingBatch = [];
  const flushBatch = async (isFinal) => {
    const batch = pendingBatch;
    pendingBatch = [];
    if (batch.length || isFinal) {
      await requestOpsApi("/api/van-hanh/du-lieu", "POST", {
        tab: OPS_TAB_ID,
        batDau: startedAtIso,
        phan: batch,
        xong: Boolean(isFinal),
        soHoiThoai: targets.length,
        loi: errors,
        giay: Math.round((Date.now() - startedAtMs) / 1000),
        boLoat: skippedBroadcasts,
      });
    }
  };

  const fetchAndEnqueue = async (target) => {
    try {
      const record = await fetchConversationMessages(target, defaultContextIso);
      pendingBatch.push(record);
      if (pendingBatch.length >= BATCH_FLUSH_SIZE) {
        await flushBatch(false);
      }
    } catch (error) {
      errors.push(`${target.conversation.id}: ${error.message}`);
    }
  };

  await runPool(targets, WORKER_COUNT, fetchAndEnqueue);

  // Refresh seen/unread state for waiting conversations that were not updated in this pass.
  const alreadyFetchedIds = new Set(targets.map((item) => item.conversation.id));
  const trackedPending = (plan.theoDoi || []).filter(([, cid]) => !alreadyFetchedIds.has(cid));
  const statusUpdates = [];
  const rereadTargets = [];

  if (trackedPending.length) {
    await runPool(trackedPending, WORKER_COUNT, async ([pageId, cid, lastMark, customerId, waitingSince]) => {
      try {
        const conversation = await getPancakeJson(`/api/v1/pages/${pageId}/conversations/${cid}`);
        if (conversation?.id) {
          statusUpdates.push({ cid, tt: serializeReadState(conversation) });
          const updatedAt = String(conversation.updated_at || "").slice(0, 19);
          if (lastMark && updatedAt > lastMark && rereadTargets.length < MAX_REREAD_CONVERSATIONS) {
            rereadTargets.push({
              pageId,
              conversation,
              customerId: customerId || conversation.customers?.[0]?.id || "",
              customSince: waitingSince || lastMark,
            });
          }
        }
      } catch (error) {
        errors.push(`${cid}: ${error.message}`);
      }
    });
  }

  if (rereadTargets.length) {
    targets.push(...rereadTargets);
    await runPool(rereadTargets, WORKER_COUNT, fetchAndEnqueue);
    await flushBatch(false);
  }

  await requestOpsApi("/api/van-hanh/du-lieu", "POST", {
    tab: OPS_TAB_ID,
    batDau: startedAtIso,
    phan: [],
    capNhatTT: statusUpdates,
  });

  // Backfill internal notes for waiting conversations missing a student course code.
  const missingCodeTargets = (plan.canMa || []).filter(([, cid]) => !alreadyFetchedIds.has(cid));
  if (missingCodeTargets.length) {
    const noteRecords = [];
    await runPool(missingCodeTargets, WORKER_COUNT, async ([pageId, cid, customerId]) => {
      try {
        const response = await getPancakeJson(
          `/api/v1/pages/${pageId}/conversations/${cid}/messages?customer_id=${customerId}`,
        );
        noteRecords.push({
          pid: pageId,
          cid,
          msgs: [],
          notes: serializeNotes(response.notes),
        });
      } catch (error) {
        errors.push(`${cid}: ${error.message}`);
      }
    });
    await requestOpsApi("/api/van-hanh/du-lieu", "POST", {
      tab: OPS_TAB_ID,
      batDau: startedAtIso,
      phan: noteRecords,
    });
  }

  await flushBatch(true);
}
