// Read-only Facebook Messenger reader for internal teacher <-> sales handoff groups.
// Opens each group in an unfocused window, scrolls up to load recent history, extracts text + heart reactions, then closes the window.
/* global chrome */

import { requestOpsApi, sleep } from "./client.js";

const MESSENGER_SCRAPE_TIMEOUT_MS = 90_000;

async function scrapeMessengerThreadInPage() {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  let messageLog = null;
  for (let i = 0; i < 40 && !messageLog; i++) {
    messageLog = document.querySelector('[role="log"]');
    if (!messageLog) await wait(500);
  }
  if (!messageLog) {
    return { loi: "không thấy khung tin (chưa đăng nhập Facebook?)" };
  }

  await wait(1500);

  const seenEntries = new Map();
  const collectVisibleBlocks = () => {
    let currentDateBreak = null;
    const nodes = messageLog.querySelectorAll(
      '[data-scope="messages_table"], [data-scope="date_break"]',
    );
    for (const element of nodes) {
      if (element.getAttribute("data-scope") === "date_break") {
        currentDateBreak = element.innerText.trim();
        continue;
      }
      const lines = element.innerText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 12);
      const dedupeKey = `${currentDateBreak || ""}|${lines.join("¦")}`;
      const hasHeartReaction = Boolean(element.querySelector('[aria-label*="reaction with ❤"]'));

      if (!seenEntries.has(dedupeKey)) {
        seenEntries.set(dedupeKey, { moc: currentDateBreak, dong: lines, tim: hasHeartReaction });
      } else if (hasHeartReaction) {
        seenEntries.get(dedupeKey).tim = true;
      }
    }
  };

  collectVisibleBlocks();

  let scrollContainer = messageLog.querySelector('[data-scope="messages_table"]');
  while (
    scrollContainer &&
    !(
      scrollContainer.scrollHeight > scrollContainer.clientHeight + 20 &&
      /(auto|scroll)/.test(getComputedStyle(scrollContainer).overflowY)
    )
  ) {
    scrollContainer = scrollContainer.parentElement;
  }

  for (let step = 0; step < 14; step++) {
    if (scrollContainer) {
      scrollContainer.scrollTop = 0;
      scrollContainer.dispatchEvent(new Event("scroll"));
    } else {
      const firstBlock = messageLog.querySelector(
        '[data-scope="messages_table"], [data-scope="date_break"]',
      );
      if (firstBlock) firstBlock.scrollIntoView({ block: "start" });
    }
    await wait(1500);
    collectVisibleBlocks();
  }

  return { khoi: [...seenEntries.values()] };
}

export async function pollMessengerGroups(groups) {
  for (const group of groups || []) {
    let tab = null;
    let popupWindow = null;

    try {
      const threadUrl = `https://www.facebook.com/messages/t/${group.id}/`;
      try {
        popupWindow = await chrome.windows.create({
          url: threadUrl,
          focused: false,
          state: "normal",
          type: "normal",
          width: 900,
          height: 900,
          left: 0,
          top: 0,
        });
        tab =
          popupWindow.tabs?.[0] ||
          (await chrome.tabs.query({ windowId: popupWindow.id }))[0] ||
          null;
      } catch {
        popupWindow = null;
      }

      if (!tab) {
        tab = await chrome.tabs.create({ url: threadUrl, active: false });
      }

      for (let i = 0; i < 40; i++) {
        const tabState = await chrome.tabs.get(tab.id);
        if (tabState.status === "complete") break;
        await sleep(500);
      }

      const execution = await Promise.race([
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: scrapeMessengerThreadInPage,
        }),
        sleep(MESSENGER_SCRAPE_TIMEOUT_MS).then(() => null),
      ]);

      const payload = execution?.[0]?.result;
      if (payload?.khoi) {
        await requestOpsApi("/api/van-hanh/messenger", "POST", {
          id: group.id,
          ten: group.ten,
          khoi: payload.khoi,
        });
      }
    } catch {
      // Retry on the next scheduled cycle.
    } finally {
      if (popupWindow) {
        try {
          await chrome.windows.remove(popupWindow.id);
        } catch {
          // Window already closed
        }
      } else if (tab) {
        try {
          await chrome.tabs.remove(tab.id);
        } catch {
          // Tab already closed
        }
      }
    }
  }
}
