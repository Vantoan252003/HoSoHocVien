// Shared mutable panel state for content-script feature modules.
// index.js fills `appState` at mount time; feature modules read it instead of
// threading the shadow root, active conversation, and signed-in user through every call.

export const appState = {
  root: null, // ShadowRoot of #tro-ly-sua-bai
  activeConvId: null, // Pancake conversation id currently selected ("<pageId>_<customerId>")
  zaloConvId: null, // 13/12: personal Zalo conversation open (pzl_u_…), tracked for Sales only (closing slip)
  user: null, // { ten, id, vai, tenVai } after login; null = signed out
  viewAs: null, // manager preview mode: null (teacher view) | "sales" | "cskh"
  isDocked: false,
  version: "",
  render: () => {},
  sessions: new Map(), // conversation id -> AI context card session
  loadConversation: async () => {},
  openReservation: () => {}, // show the Bảo lưu module of the open conversation
};

export function queryPanel(selector) {
  return appState.root ? appState.root.querySelector(selector) : null;
}

export function queryPanelAll(selector) {
  return appState.root ? [...appState.root.querySelectorAll(selector)] : [];
}

export function requestRender() {
  appState.render();
}

// Panel mode by role: Sales and CSKH get their own panels; managers can preview them.
export function getPanelMode() {
  const role = appState.user?.vai;
  if (role === "sales" || (role === "ql" && appState.viewAs === "sales")) return "sales";
  if (role === "cskh" || (role === "ql" && appState.viewAs === "cskh")) return "cskh";
  return "gv";
}

export function isManager() {
  return appState.user?.vai === "ql";
}

// Bind click handlers to every element matching `selector` inside the panel.
export function onPanelClick(selector, handler) {
  queryPanelAll(selector).forEach((element) => {
    element.onclick = (event) => handler(element, event);
  });
}

// Short status messages ("loa") that clear themselves after a few seconds.
export function flashMessage(holder, text, durationMs = 4000) {
  holder.msg = text;
  requestRender();
  setTimeout(() => {
    if (holder.msg === text) {
      holder.msg = "";
      requestRender();
    }
  }, durationMs);
}
