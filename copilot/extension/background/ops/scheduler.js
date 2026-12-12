// Periodic operations scheduler driven by chrome.alarms (wakes service worker every minute).
/* global chrome */

import { OPS_TAB_ID, requestOpsApi } from "./client.js";
import { pollMessengerGroups } from "./messenger-reader.js";
import { pollPancakeConversations } from "./pancake-reader.js";
import { fetchShiftSchedule } from "./shift-schedule.js";

const ALARM_NAME = "van-hanh";
const KEEP_ALIVE_INTERVAL_MS = 20_000;

let isPolling = false;

async function runOpsCycle() {
  if (isPolling) return;

  const plan = await requestOpsApi("/api/van-hanh/luot", "POST", { tab: OPS_TAB_ID });
  if (plan.loi || !plan.duoc) return;

  if (plan.lich) {
    const schedule = await fetchShiftSchedule(plan.lich.sheetId, plan.lich.tabs);
    await requestOpsApi("/api/van-hanh/lich-ca", "POST", {
      html: schedule.html,
      csv: schedule.csv,
    });
  }

  if (!plan.can) return;

  isPolling = true;
  // Chrome terminates idle MV3 service workers after ~30s without extension API calls.
  // Ping a cheap runtime API every 20s while a multi-minute poll is active.
  const keepAliveTimer = setInterval(() => chrome.runtime.getPlatformInfo(() => {}), KEEP_ALIVE_INTERVAL_MS);

  try {
    // Poll Messenger handoff groups first so the Pancake summary immediately reflects latest handoffs.
    if (plan.messenger) {
      await pollMessengerGroups(plan.messenger);
    }
  } catch {
    // Do not block the Pancake poll if Messenger fails.
  }

  try {
    await pollPancakeConversations(plan);
  } catch (error) {
    await requestOpsApi("/api/van-hanh/du-lieu", "POST", {
      tab: OPS_TAB_ID,
      xong: true,
      thatBai: true,
      loi: [String(error.message || error)],
    });
  } finally {
    isPolling = false;
    clearInterval(keepAliveTimer);
  }
}

function ensureAlarmScheduled() {
  chrome.alarms.get(ALARM_NAME, (existing) => {
    if (!existing) {
      chrome.alarms.create(ALARM_NAME, {
        periodInMinutes: 1,
        delayInMinutes: 0.1,
      });
    }
  });
}

export function registerOpsScheduler() {
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARM_NAME) {
      runOpsCycle();
    }
  });
  chrome.runtime.onInstalled.addListener(ensureAlarmScheduled);
  chrome.runtime.onStartup.addListener(ensureAlarmScheduled);
  ensureAlarmScheduled();
}
