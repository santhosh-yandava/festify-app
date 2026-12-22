const API_BASE = "/api";
const TOKEN_KEY = "PaisaCircle_jwt_token";
const USER_KEY = "PaisaCircle_user_data";

const params = new URLSearchParams(window.location.search);
const groupId = params.get("groupId");

const groupTitleEl = document.getElementById("groupTitle");
const sharedSearchWrap = document.getElementById("sharedSearchWrap");
const sharedSearchInput = document.getElementById("sharedSearchInput");

const fundsBody = document.getElementById("fundsBody");
const expensesBody = document.getElementById("expensesBody");
const totalFundsEl = document.getElementById("totalFunds");
const totalExpensesEl = document.getElementById("totalExpenses");

const fundBar = document.getElementById("fundActionBar");
const fundLabel = document.getElementById("fundActionLabel");
const expenseBar = document.getElementById("expenseActionBar");
const expenseLabel = document.getElementById("expenseActionLabel");

const chatActionBar = document.getElementById("chatActionBar");
const chatActionLabel = document.getElementById("chatActionLabel");
const chatInput = document.getElementById("chatInput");
const chatSendBtn = document.getElementById("chatSendBtn");

let activeTab = "chat";
let PaisaCircleModeEnabled = false;
let fundsCache = [];
let expensesCache = [];
let selectedFund = null;
let selectedExpense = null;

let lastMessageId = 0;
let lastReadSentId = 0;
let chatPollTimer = null;
let financePollTimer = null;
let backgroundSyncTimer = null;

const messagesById = new Map();
const selectedMessageIds = new Set();
let isSelectionMode = false;
let replyTargetMessage = null;
let editingMessageId = null;
let isSettling = false;
let isLeftGroup = false;

let toastTimer = null;
let sheetRejectResolver = null;

function escapeHtml(text) {
  if (text == null) return "";
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function getPaisaCircleModeKey() {
  return `PaisaCircle_mode_${groupId}`;
}

function PaisaCircleClearAuthAndRedirect() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem("token");
  localStorage.removeItem("jwtToken");
  if (!window.location.pathname.endsWith("/login.html")) {
    window.location.replace("login.html");
  }
}

function PaisaCircleIsTokenExpired(token) {
  if (!token) return true;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return true;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (!payload.exp) return false;
    return Date.now() >= payload.exp * 1000 - 10000;
  } catch {
    return true;
  }
}

function getToken() {
  const t =
    localStorage.getItem(TOKEN_KEY) ||
    localStorage.getItem("token") ||
    localStorage.getItem("jwtToken") ||
    "";
  if (!t || PaisaCircleIsTokenExpired(t)) {
    PaisaCircleClearAuthAndRedirect();
    return "";
  }
  return t;
}

function authHeaders() {
  const headers = { "Content-Type": "application/json" };
  const t = getToken();
  if (t) headers["Authorization"] = `Bearer ${t}`;
  return headers;
}

async function apiFetch(url, options = {}) {
  const token = getToken();
  if (!token) throw new Error("Session expired");

  const headers = new Headers(options.headers || {});
  headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    PaisaCircleClearAuthAndRedirect();
    throw new Error("Unauthorized");
  }
  return res;
}

function ensureMobileUiHelpers() {
  if (!document.getElementById("PaisaCircleToast")) {
    const toast = document.createElement("div");
    toast.id = "PaisaCircleToast";
    toast.style.cssText =
      "position:fixed;left:50%;bottom:84px;transform:translateX(-50%) translateY(16px);max-width:calc(100vw - 32px);padding:10px 16px;border-radius:999px;background:#3B286D;color:#FFFFFF;font-size:13px;font-weight:600;box-shadow:0 10px 25px rgba(59,40,109,0.28);opacity:0;pointer-events:none;transition:opacity 0.2s ease,transform 0.2s ease;z-index:200;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
    document.body.appendChild(toast);
  }

  if (!document.getElementById("PaisaCircleSheetBackdrop")) {
    const backdrop = document.createElement("div");
    backdrop.id = "PaisaCircleSheetBackdrop";
    backdrop.style.cssText =
      "position:fixed;inset:0;background:rgba(44,29,84,0.48);backdrop-filter:blur(2px);display:none;align-items:flex-end;justify-content:center;z-index:210;padding:0;";
    backdrop.innerHTML = `
      <div id="PaisaCircleSheetCard" style="width:100%;max-width:680px;background:#FFFFFF;border-radius:20px 20px 0 0;padding:18px 18px 22px;box-shadow:0 -12px 32px rgba(59,40,109,0.22);max-height:82vh;overflow-y:auto;">
        <div style="width:40px;height:4px;border-radius:999px;background:#CBD5E1;margin:0 auto 14px;"></div>
        <div id="PaisaCircleSheetTitle" style="font-size:16px;font-weight:800;color:#322659;margin-bottom:10px;"></div>
        <div id="PaisaCircleSheetBody" style="font-size:13px;color:#322659;line-height:1.5;margin-bottom:12px;"></div>
        <div id="PaisaCircleSheetActions" style="display:flex;flex-direction:column;gap:8px;"></div>
      </div>
    `;
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeSheet(false);
    });
    document.body.appendChild(backdrop);
  }
}

function showToast(message, type = "info") {
  ensureMobileUiHelpers();
  const toast = document.getElementById("PaisaCircleToast");
  if (!toast) return;
  toast.textContent = message;
  toast.style.background = type === "error" ? "#B91C1C" : "#3B286D";
  toast.style.opacity = "1";
  toast.style.transform = "translateX(-50%) translateY(0)";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(-50%) translateY(16px)";
  }, 2400);
}

function closeSheet(confirmed = false) {
  const backdrop = document.getElementById("PaisaCircleSheetBackdrop");
  if (backdrop) backdrop.style.display = "none";
  if (sheetRejectResolver) {
    const resolve = sheetRejectResolver;
    sheetRejectResolver = null;
    resolve(confirmed);
  }
}

function openSheet({ title, bodyHtml, actions = [], showCancel = true }) {
  ensureMobileUiHelpers();
  const backdrop = document.getElementById("PaisaCircleSheetBackdrop");
  const titleEl = document.getElementById("PaisaCircleSheetTitle");
  const bodyEl = document.getElementById("PaisaCircleSheetBody");
  const actionsEl = document.getElementById("PaisaCircleSheetActions");
  if (!backdrop || !titleEl || !bodyEl || !actionsEl) return;

  titleEl.textContent = title || "";
  titleEl.classList.toggle("hidden", !title);
  bodyEl.innerHTML = bodyHtml || "";
  actionsEl.innerHTML = "";

  actions.forEach((act) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = act.label;
    const isDanger = act.variant === "danger";
    const isPrimary = act.variant === "primary";
    btn.style.cssText = isDanger
      ? "width:100%;padding:12px 14px;border:none;border-radius:12px;background:#DC2626;color:#FFFFFF;font-size:14px;font-weight:700;cursor:pointer;"
      : isPrimary
      ? "width:100%;padding:12px 14px;border:none;border-radius:12px;background:#3B286D;color:#FFFFFF;font-size:14px;font-weight:700;cursor:pointer;"
      : "width:100%;padding:12px 14px;border:1px solid #E2E8F0;border-radius:12px;background:#F3F0FF;color:#322659;font-size:14px;font-weight:700;cursor:pointer;";
    btn.addEventListener("click", async () => {
      const handler = act.onClick;
      closeSheet(true);
      if (handler) await handler();
    });
    actionsEl.appendChild(btn);
  });

  if (showCancel) {
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Cancel";
    cancelBtn.style.cssText =
      "width:100%;padding:11px 14px;border:none;border-radius:12px;background:transparent;color:#8A94A6;font-size:13px;font-weight:700;cursor:pointer;";
    cancelBtn.addEventListener("click", () => closeSheet(false));
    actionsEl.appendChild(cancelBtn);
  }

  backdrop.style.display = "flex";
}

function confirmSheet(title, messageHtml, confirmLabel = "Confirm", danger = false) {
  return new Promise((resolve) => {
    sheetRejectResolver = resolve;
    openSheet({
      title,
      bodyHtml: `<p style="margin:0;color:#322659;">${messageHtml}</p>`,
      actions: [
        {
          label: confirmLabel,
          variant: danger ? "danger" : "primary",
          onClick: () => {},
        },
      ],
    });
  });
}

function getHiddenMsgKey() {
  return `PaisaCircle_hidden_msgs_${groupId}`;
}

function getHiddenMessageIds() {
  try {
    const raw = JSON.parse(localStorage.getItem(getHiddenMsgKey()) || "[]");
    return new Set(Array.isArray(raw) ? raw.map(Number) : []);
  } catch {
    return new Set();
  }
}

function addHiddenMessageIds(ids) {
  const set = getHiddenMessageIds();
  ids.forEach((id) => set.add(Number(id)));
  localStorage.setItem(getHiddenMsgKey(), JSON.stringify([...set]));
}

function applyRole(roleValue) {
  const cached = sessionStorage.getItem("PaisaCircle_group_role_" + groupId) || "";
  const resolved = String(roleValue || cached || "MEMBER").toUpperCase();
  isLeftGroup = resolved === "LEFT";
  document.body.dataset.role = resolved === "ADMIN" ? "admin" : "member";
  document.body.dataset.left = isLeftGroup ? "true" : "false";
  if (roleValue) sessionStorage.setItem("PaisaCircle_group_role_" + groupId, resolved);

  const chatForm = document.getElementById("chatForm");
  const addFundFab = document.getElementById("addFundFab");
  const addExpenseFab = document.getElementById("addExpenseFab");
  const settleBtn = document.getElementById("paySettleBtn") || document.getElementById("settleBtn");

  if (chatForm) chatForm.classList.toggle("hidden", isLeftGroup);
  if (addFundFab) addFundFab.classList.toggle("hidden", isLeftGroup || !isAdmin());
  if (addExpenseFab) addExpenseFab.classList.toggle("hidden", isLeftGroup || !isAdmin());
  if (settleBtn) settleBtn.classList.toggle("hidden", isLeftGroup || !isAdmin());

  let banner = document.getElementById("leftGroupBanner");
  const chatSection = document.getElementById("section-chat");
  if (isLeftGroup && chatSection && !banner) {
    banner = document.createElement("div");
    banner.id = "leftGroupBanner";
    banner.className = "row-action-bar";
    banner.textContent = "You left this group. Viewing history up to your exit; PDF download is still available.";
    chatSection.prepend(banner);
  } else if (!isLeftGroup && banner) {
    banner.remove();
  }
}

function isAdmin() {
  return document.body.dataset.role === "admin" && !isLeftGroup;
}

function formatINR(v) {
  return `₹${Number(v || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function attachLinks() {
  const q = `?groupId=${encodeURIComponent(groupId)}`;
  ["membersLink", "payTrackingLink", "addFundFab", "addExpenseFab"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const base = (el.getAttribute("href") || "").split("?")[0];
    if (base) el.setAttribute("href", `${base}${q}`);
  });
}

function syncBackLinkForTab() {
  const backLink = document.getElementById("bannerBackLink");
  if (!backLink) return;
  if (activeTab !== "chat") {
    backLink.href = "#chat";
    backLink.title = "Back to Chat";
  } else {
    backLink.href = "dashboard.html";
    backLink.title = "Back to Groups";
  }
}

document.getElementById("bannerBackLink")?.addEventListener("click", (e) => {
  if (activeTab !== "chat") {
    e.preventDefault();
    switchTab("chat");
  }
});

function setPaisaCircleMode(enabled) {
  PaisaCircleModeEnabled = Boolean(enabled);
  document.body.dataset.PaisaCircleMode = PaisaCircleModeEnabled ? "on" : "off";
  if (groupId) {
    sessionStorage.setItem(getPaisaCircleModeKey(), PaisaCircleModeEnabled ? "on" : "off");
  }

  const actionCard = document.querySelector(".action-card");
  if (actionCard) {
    actionCard.classList.toggle("hidden", !PaisaCircleModeEnabled);
  }

  syncBackLinkForTab();
}

function updatePayView() {
  const fSum = fundsCache.reduce((s, x) => s + Number(x.cashAmount || 0), 0);
  const eSum = expensesCache.reduce((s, x) => s + Number(x.amount || 0), 0);

  const balanceEl = document.getElementById("payBalance");
  const spentEl = document.getElementById("paySpent");
  const fundsEl = document.getElementById("payFunds");

  if (balanceEl) balanceEl.textContent = formatINR(fSum - eSum);
  if (spentEl) spentEl.textContent = formatINR(eSum);
  if (fundsEl) fundsEl.textContent = formatINR(fSum);
}

async function refreshFinanceData() {
  if (!groupId) return;
  try {
    const [gRes, fRes, eRes] = await Promise.all([
      apiFetch(`${API_BASE}/groups/${groupId}`, { cache: "no-store" }),
      apiFetch(`${API_BASE}/groups/${groupId}/funds`, { cache: "no-store" }),
      apiFetch(`${API_BASE}/groups/${groupId}/expenses`, { cache: "no-store" }),
    ]);

    if (gRes.ok) {
      const g = await gRes.json();
      if (groupTitleEl) {
        groupTitleEl.textContent = g.groupName || g.name || `Group #${groupId}`;
      }
      applyRole(g.currentUserRole || g.role || g.memberRole);
    }

    if (fRes.ok) {
      const fData = await fRes.json();
      fundsCache = Array.isArray(fData) ? fData : [];
      sessionStorage.setItem("PaisaCircle_funds_cache_" + groupId, JSON.stringify(fundsCache));
    }

    if (eRes.ok) {
      const eData = await eRes.json();
      expensesCache = Array.isArray(eData) ? eData : [];
      sessionStorage.setItem("PaisaCircle_expenses_cache_" + groupId, JSON.stringify(expensesCache));
    }
  } catch {}

  const kw = sharedSearchInput?.value || "";
  renderFunds(kw);
  renderExpenses(kw);
  updatePayView();
}

function startFinancePolling() {
  stopFinancePolling();
  refreshFinanceData();
  financePollTimer = setInterval(() => {
    if (!isLeftGroup && activeTab !== "chat" && document.visibilityState === "visible") {
      refreshFinanceData();
    }
  }, 5000);
}

function stopFinancePolling() {
  if (financePollTimer) {
    clearInterval(financePollTimer);
    financePollTimer = null;
  }
}

function startBackgroundSync() {
  if (backgroundSyncTimer) clearInterval(backgroundSyncTimer);
  backgroundSyncTimer = setInterval(() => {
    if (!isLeftGroup && groupId && activeTab === "chat" && document.visibilityState === "visible") {
      refreshFinanceData();
    }
  }, 10000);
}

function switchTab(tab) {
  activeTab = ["funds", "expense", "chat", "pay"].includes(tab) ? tab : "chat";
  document.body.dataset.activeTab = activeTab;
  syncBackLinkForTab();

  ["funds", "expense", "chat", "pay"].forEach((t) => {
    document.getElementById(`section-${t}`)?.classList.toggle("hidden", t !== activeTab);
    document.getElementById(`nav-${t}`)?.classList.toggle("active", t === activeTab);
  });

  const actionCard = document.querySelector(".action-card");
  if (actionCard) {
    actionCard.classList.toggle("hidden", !PaisaCircleModeEnabled);
  }

  const showSearch = activeTab === "funds" || activeTab === "expense";
  sharedSearchWrap?.classList.toggle("hidden", !showSearch);

  const kw = sharedSearchInput?.value || "";
  if (activeTab === "funds") renderFunds(kw);
  if (activeTab === "expense") renderExpenses(kw);
  if (activeTab === "pay") updatePayView();

  if (activeTab === "chat") {
    stopFinancePolling();
    startChatPolling();
  } else {
    stopChatPolling();
    startFinancePolling();
  }
}

document.querySelectorAll(".action-card .action-item").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

function getSortedFunds(list) {
  return [...list].sort((a, b) => {
    const idDiff = Number(b.fundId || 0) - Number(a.fundId || 0);
    if (idDiff !== 0) return idDiff;
    return String(b.fundDate || "").localeCompare(String(a.fundDate || ""));
  });
}

function renderFunds(keyword = "") {
  if (!fundsBody) return;
  const kw = keyword.trim().toLowerCase();
  const baseList = kw
    ? fundsCache.filter((f) =>
        `${f.contributorName || ""} ${f.itemDescription || ""}`.toLowerCase().includes(kw)
      )
    : fundsCache;
  const list = getSortedFunds(baseList);

  fundsBody.innerHTML = "";
  if (!list.length) {
    const tr = fundsBody.insertRow();
    const td = tr.insertCell();
    td.colSpan = 5;
    td.textContent = "No contributions found.";
  } else {
    list.forEach((f) => {
      const tr = fundsBody.insertRow();
      tr.style.cursor = isAdmin() ? "pointer" : "default";

      tr.insertCell().textContent = f.contributorName || "-";
      tr.insertCell().textContent = formatINR(f.cashAmount);
      tr.insertCell().textContent = f.itemDescription || "-";

      const fromTd = tr.insertCell();
      fromTd.className = "admin-only";
      fromTd.textContent = f.addedByUsername || "-";

      tr.insertCell().textContent = f.fundDate ? String(f.fundDate).slice(0, 10) : "-";

      tr.addEventListener("dblclick", () => {
        if (!isAdmin()) return;
        selectedFund = f;
        if (fundLabel) fundLabel.textContent = `${f.contributorName} (${formatINR(f.cashAmount)})`;
        fundBar?.classList.remove("hidden");
      });
    });
  }

  const sum = fundsCache.reduce((acc, x) => acc + Number(x.cashAmount || 0), 0);
  if (totalFundsEl) totalFundsEl.textContent = formatINR(sum);
}

function getSortedExpenses(list) {
  return [...list].sort((a, b) => {
    const idDiff = Number(b.expenseId || 0) - Number(a.expenseId || 0);
    if (idDiff !== 0) return idDiff;
    return String(b.expenseDate || "").localeCompare(String(a.expenseDate || ""));
  });
}

function renderExpenses(keyword = "") {
  if (!expensesBody) return;
  const kw = keyword.trim().toLowerCase();
  const baseList = kw
    ? expensesCache.filter((e) => String(e.itemName || "").toLowerCase().includes(kw))
    : expensesCache;
  const list = getSortedExpenses(baseList);

  expensesBody.innerHTML = "";
  if (!list.length) {
    const tr = expensesBody.insertRow();
    const td = tr.insertCell();
    td.colSpan = 4;
    td.textContent = "No expenses found.";
  } else {
    list.forEach((ex) => {
      const tr = expensesBody.insertRow();
      tr.style.cursor = isAdmin() ? "pointer" : "default";

      tr.insertCell().textContent = ex.itemName || "-";
      tr.insertCell().textContent = formatINR(ex.amount);

      const fromTd = tr.insertCell();
      fromTd.className = "admin-only";
      fromTd.textContent = ex.addedByUsername || "-";

      tr.insertCell().textContent = ex.expenseDate ? String(ex.expenseDate).slice(0, 10) : "-";

      tr.addEventListener("dblclick", () => {
        if (!isAdmin()) return;
        selectedExpense = ex;
        if (expenseLabel) expenseLabel.textContent = `${ex.itemName} (${formatINR(ex.amount)})`;
        expenseBar?.classList.remove("hidden");
      });
    });
  }

  const sum = expensesCache.reduce((acc, x) => acc + Number(x.amount || 0), 0);
  if (totalExpensesEl) totalExpensesEl.textContent = formatINR(sum);
}

async function loadData() {
  const cachedName = sessionStorage.getItem("PaisaCircle_group_name_" + groupId);
  if (groupTitleEl && cachedName) groupTitleEl.textContent = cachedName;
  applyRole(null);

  try {
    const [gRes, fRes, eRes] = await Promise.all([
      apiFetch(`${API_BASE}/groups/${groupId}`, { cache: "no-store" }),
      apiFetch(`${API_BASE}/groups/${groupId}/funds`, { cache: "no-store" }),
      apiFetch(`${API_BASE}/groups/${groupId}/expenses`, { cache: "no-store" }),
    ]);

    if (gRes.ok) {
      const g = await gRes.json();
      if (groupTitleEl) {
        groupTitleEl.textContent = g.groupName || g.name || cachedName || `Group #${groupId}`;
      }
      applyRole(g.currentUserRole || g.role || g.memberRole);
    }
    if (fRes.ok) fundsCache = await fRes.json();
    if (eRes.ok) expensesCache = await eRes.json();
  } catch {
    fundsCache = JSON.parse(sessionStorage.getItem("PaisaCircle_funds_cache_" + groupId) || "[]");
    expensesCache = JSON.parse(sessionStorage.getItem("PaisaCircle_expenses_cache_" + groupId) || "[]");
  }

  sessionStorage.setItem("PaisaCircle_funds_cache_" + groupId, JSON.stringify(fundsCache));
  sessionStorage.setItem("PaisaCircle_expenses_cache_" + groupId, JSON.stringify(expensesCache));

  renderFunds(sharedSearchInput?.value || "");
  renderExpenses(sharedSearchInput?.value || "");
  updatePayView();
}

sharedSearchInput?.addEventListener("input", (e) => {
  const val = e.target.value;
  if (activeTab === "funds") renderFunds(val);
  if (activeTab === "expense") renderExpenses(val);
});

document.getElementById("fundUpdateBtn")?.addEventListener("click", () => {
  if (!selectedFund || isLeftGroup) return;
  sessionStorage.setItem("PaisaCircle_edit_fund_" + groupId, JSON.stringify(selectedFund));
  window.location.href = `add-fund.html?groupId=${encodeURIComponent(groupId)}&editId=${encodeURIComponent(selectedFund.fundId)}`;
});

document.getElementById("fundDeleteBtn")?.addEventListener("click", async () => {
  if (!selectedFund || isLeftGroup) return;
  const ok = await confirmSheet(
    "Delete Contribution",
    `Remove contribution by <b>${escapeHtml(selectedFund.contributorName)}</b>?`,
    "Delete",
    true
  );
  if (!ok) return;

  try {
    const res = await apiFetch(`${API_BASE}/groups/${groupId}/funds/${selectedFund.fundId}`, {
      method: "DELETE",
    });
    if (!res.ok) return showToast(await res.text().catch(() => "Delete failed."), "error");
  } catch {
    return;
  }

  fundsCache = fundsCache.filter((x) => x.fundId !== selectedFund.fundId);
  sessionStorage.setItem("PaisaCircle_funds_cache_" + groupId, JSON.stringify(fundsCache));
  selectedFund = null;
  fundBar?.classList.add("hidden");
  renderFunds(sharedSearchInput?.value || "");
  updatePayView();
  showToast("Contribution deleted.");
});

document.getElementById("fundCloseBtn")?.addEventListener("click", () => {
  selectedFund = null;
  fundBar?.classList.add("hidden");
});

document.getElementById("expenseUpdateBtn")?.addEventListener("click", () => {
  if (!selectedExpense || isLeftGroup) return;
  sessionStorage.setItem("PaisaCircle_edit_expense_" + groupId, JSON.stringify(selectedExpense));
  window.location.href = `add-expense.html?groupId=${encodeURIComponent(groupId)}&editId=${encodeURIComponent(selectedExpense.expenseId)}`;
});

document.getElementById("expenseDeleteBtn")?.addEventListener("click", async () => {
  if (!selectedExpense || isLeftGroup) return;
  const ok = await confirmSheet(
    "Delete Expense",
    `Remove expense <b>${escapeHtml(selectedExpense.itemName)}</b>?`,
    "Delete",
    true
  );
  if (!ok) return;

  try {
    const res = await apiFetch(`${API_BASE}/groups/${groupId}/expenses/${selectedExpense.expenseId}`, {
      method: "DELETE",
    });
    if (!res.ok) return showToast(await res.text().catch(() => "Delete failed."), "error");
  } catch {
    return;
  }

  expensesCache = expensesCache.filter((x) => x.expenseId !== selectedExpense.expenseId);
  sessionStorage.setItem("PaisaCircle_expenses_cache_" + groupId, JSON.stringify(expensesCache));
  selectedExpense = null;
  expenseBar?.classList.add("hidden");
  renderExpenses(sharedSearchInput?.value || "");
  updatePayView();
  showToast("Expense deleted.");
});

document.getElementById("expenseCloseBtn")?.addEventListener("click", () => {
  selectedExpense = null;
  expenseBar?.classList.add("hidden");
});

function ensureAttachmentSheet() {
  const attachBtn = document.getElementById("chatAttachBtn");
  if (!attachBtn || attachBtn.dataset.bound === "true") return;
  attachBtn.dataset.bound = "true";

  attachBtn.addEventListener("click", () => {
    if (isLeftGroup) {
      showToast("Read-only mode. Use PDF download.", "error");
      return;
    }

    openSheet({
      title: "",
      showCancel: false,
      bodyHtml: `
        <div class="attach-grid">
          <button type="button" id="PaisaCircleToggleTile" class="attach-tile ${PaisaCircleModeEnabled ? "is-on" : ""}">
            <span class="attach-tile-icon">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true">
                <path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2zm4 5v2h8V9H8zm0 4v2h5v-2H8z"/>
              </svg>
            </span>
            <span class="attach-tile-label">PaisaCircle</span>
          </button>
        </div>
      `,
      actions: [],
    });

    const tile = document.getElementById("PaisaCircleToggleTile");
    tile?.addEventListener("click", () => {
      const nextState = !PaisaCircleModeEnabled;
      setPaisaCircleMode(nextState);
      tile.classList.toggle("is-on", nextState);
      closeSheet(true);
      showToast(nextState ? "PaisaCircle ON" : "PaisaCircle OFF");
    });
  });
}

function ensureChatExtras() {
  ensureMobileUiHelpers();
  ensureAttachmentSheet();

  const menu = document.querySelector(".menu-dropdown");
  if (menu && !document.getElementById("clearChatLink")) {
    const link = document.createElement("a");
    link.id = "clearChatLink";
    link.href = "#";
    link.textContent = "Clear chat";
    link.addEventListener("click", async (e) => {
      e.preventDefault();
      menu.closest("details")?.removeAttribute("open");
      const ok = await confirmSheet(
        "Clear Chat",
        "Clear chat history for you? Other members will not be affected.",
        "Clear chat",
        true
      );
      if (!ok) return;
      try {
        const res = await apiFetch(`${API_BASE}/groups/${groupId}/messages/clear`, {
          method: "POST",
        });
        if (!res.ok) return showToast(await res.text().catch(() => "Failed to clear chat."), "error");
        messagesById.clear();
        selectedMessageIds.clear();
        isSelectionMode = false;
        lastMessageId = 0;
        clearReplyQuote();
        syncSelectionCheckboxes();
        updateChatActionBar();
        const box = document.getElementById("chatMessagesBox");
        if (box) box.innerHTML = `<p class="loading-state">Chat cleared.</p>`;
        showToast("Chat cleared for you.");
      } catch {
        showToast("Network error while clearing chat.", "error");
      }
    });
    menu.appendChild(link);
  }

  const chatForm = document.getElementById("chatForm");
  if (chatForm && !document.getElementById("replyQuoteBar")) {
    const qBar = document.createElement("div");
    qBar.id = "replyQuoteBar";
    qBar.className = "hidden";
    qBar.style.cssText =
      "position:fixed;left:50%;bottom:60px;transform:translateX(-50%);width:calc(100% - 28px);max-width:652px;background:#F3F0FF;border:1px solid #3B286D;border-radius:12px;padding:8px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px;z-index:44;";
    qBar.innerHTML = `
      <div style="min-width:0;font-size:12px;">
        <div id="replyQuoteSender" style="font-weight:800;color:#3B286D;"></div>
        <div id="replyQuoteText" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#322659;"></div>
      </div>
      <button type="button" id="replyQuoteClose" class="btn-close">✕</button>
    `;
    chatForm.parentElement.insertBefore(qBar, chatForm);
    document.getElementById("replyQuoteClose")?.addEventListener("click", clearReplyQuote);
  }

  if (chatActionBar && !document.getElementById("chatReplyBtn")) {
    const btns = chatActionBar.querySelector(".row-action-btns");
    const closeBtn = document.getElementById("chatCloseBtn");
    const makeBtn = (id, text, cls) => {
      const b = document.createElement("button");
      b.type = "button";
      b.id = id;
      b.className = cls;
      b.textContent = text;
      return b;
    };
    const replyBtn = makeBtn("chatReplyBtn", "Reply", "btn-close");
    const copyBtn = makeBtn("chatCopyBtn", "Copy", "btn-close");
    const infoBtn = makeBtn("chatInfoBtn", "Info", "btn-close");
    const delMeBtn = makeBtn("chatDeleteMeBtn", "Delete for me", "btn-close");
    if (btns && closeBtn) {
      btns.insertBefore(delMeBtn, closeBtn);
      btns.insertBefore(infoBtn, closeBtn);
      btns.insertBefore(copyBtn, closeBtn);
      btns.insertBefore(replyBtn, closeBtn);
    }
    replyBtn.addEventListener("click", startReplyToSelected);
    copyBtn.addEventListener("click", copySelectedMessages);
    infoBtn.addEventListener("click", openMessageInfoModal);
    delMeBtn.addEventListener("click", deleteSelectedForMe);
  }

  const delBtn = document.getElementById("chatDeleteBtn");
  if (delBtn) delBtn.textContent = "Delete for everyone";
}

function setReplyQuote(msg) {
  if (!msg || isLeftGroup) return;
  replyTargetMessage = msg;
  const bar = document.getElementById("replyQuoteBar");
  const sender = document.getElementById("replyQuoteSender");
  const text = document.getElementById("replyQuoteText");
  if (sender) sender.textContent = `Replying to ${msg.senderName || "Member"}`;
  if (text) text.textContent = msg.deleted ? "This message was deleted" : (msg.content || "");
  bar?.classList.remove("hidden");
  chatInput?.focus();
}

function clearReplyQuote() {
  replyTargetMessage = null;
  document.getElementById("replyQuoteBar")?.classList.add("hidden");
}

function startReplyToSelected() {
  const ids = [...selectedMessageIds];
  if (ids.length !== 1) return;
  const msg = messagesById.get(ids[0]);
  clearChatSelection();
  setReplyQuote(msg);
}

async function copySelectedMessages() {
  const ids = [...selectedMessageIds].sort((a, b) => a - b);
  if (!ids.length) return;
  const lines = ids
    .map((id) => messagesById.get(id))
    .filter(Boolean)
    .map((m) => (ids.length === 1 ? (m.content || "") : `${m.senderName || "Member"}: ${m.content || ""}`));
  const text = lines.join("\n");
  try {
    await navigator.clipboard.writeText(text);
    showToast(ids.length > 1 ? `Copied ${ids.length} messages` : "Message copied");
  } catch {
    showToast("Clipboard copy failed", "error");
  }
  clearChatSelection();
}

function openMessageInfoModal() {
  const ids = [...selectedMessageIds];
  if (ids.length !== 1) return;
  const msg = messagesById.get(ids[0]);
  if (!msg) return;
  const readBy = Array.isArray(msg.readBy) ? msg.readBy : [];
  const unreadBy = Array.isArray(msg.unreadBy) ? msg.unreadBy : [];
  const renderPills = (list, emptyText) =>
    list.length
      ? list
          .map(
            (n) =>
              `<span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#F3F0FF;color:#3B286D;font-size:12px;font-weight:600;margin:2px;">${escapeHtml(n)}</span>`
          )
          .join("")
      : `<span style="color:#8A94A6;font-size:12px;">${escapeHtml(emptyText)}</span>`;

  openSheet({
    title: "Message Info",
    bodyHtml: `
      <div style="margin-bottom:12px;">
        <div style="font-weight:700;color:#3B286D;margin-bottom:4px;">Read by (${readBy.length})</div>
        <div>${renderPills(readBy, "No one yet")}</div>
      </div>
      <div>
        <div style="font-weight:700;color:#8A94A6;margin-bottom:4px;">Not read yet (${unreadBy.length})</div>
        <div>${renderPills(unreadBy, "Everyone read")}</div>
      </div>
    `,
  });
}

async function deleteSelectedForMe() {
  const ids = [...selectedMessageIds];
  if (!ids.length) return;
  const ok = await confirmSheet(
    "Delete for me",
    `Hide <b>${ids.length}</b> selected message(s) only on your device?`,
    "Delete for me",
    true
  );
  if (!ok) return;
  addHiddenMessageIds(ids);
  ids.forEach((id) => {
    document.querySelector(`.chat-msg-row[data-row-id="${id}"]`)?.remove();
  });
  clearChatSelection();
  showToast("Deleted for you");
}

function updateChatActionBar() {
  if (!chatActionBar) return;
  const count = selectedMessageIds.size;
  if (!isSelectionMode || count === 0) {
    chatActionBar.classList.add("hidden");
    return;
  }

  chatActionBar.classList.remove("hidden");
  if (chatActionLabel) {
    chatActionLabel.textContent = `${count} selected`;
  }

  const editBtn = document.getElementById("chatEditBtn");
  const replyBtn = document.getElementById("chatReplyBtn");
  const infoBtn = document.getElementById("chatInfoBtn");
  const delMeBtn = document.getElementById("chatDeleteMeBtn");
  const delEveryoneBtn = document.getElementById("chatDeleteBtn");

  const selectedMsgs = [...selectedMessageIds].map((id) => messagesById.get(id)).filter(Boolean);
  const canDeleteEveryone =
    !isLeftGroup &&
    selectedMsgs.length > 0 &&
    selectedMsgs.every((m) => !m.deleted && (m.mine || isAdmin()));

  if (editBtn) {
    const single = count === 1 ? selectedMsgs[0] : null;
    const canEdit = Boolean(single && !single.deleted && (single.mine || isAdmin()) && !isLeftGroup);
    editBtn.classList.toggle("hidden", !canEdit);
  }
  if (replyBtn) replyBtn.classList.toggle("hidden", count !== 1 || isLeftGroup);
  if (infoBtn) {
    const single = count === 1 ? selectedMsgs[0] : null;
    infoBtn.classList.toggle("hidden", !(single && single.mine));
  }
  if (delMeBtn) delMeBtn.classList.toggle("hidden", count === 0);
  if (delEveryoneBtn) delEveryoneBtn.classList.toggle("hidden", !canDeleteEveryone);
}

function syncSelectionCheckboxes() {
  document.body.classList.toggle("chat-selecting", isSelectionMode);
  document.querySelectorAll(".chat-select-checkbox").forEach((cb) => {
    const id = Number(cb.dataset.id);
    cb.checked = selectedMessageIds.has(id);
  });
}

function clearChatSelection() {
  selectedMessageIds.clear();
  isSelectionMode = false;
  document.querySelectorAll(".chat-msg.selected").forEach((el) => el.classList.remove("selected"));
  syncSelectionCheckboxes();
  updateChatActionBar();
}

function toggleMessageSelection(msgId, wrapEl) {
  if (selectedMessageIds.has(msgId)) {
    selectedMessageIds.delete(msgId);
    wrapEl?.classList.remove("selected");
  } else {
    selectedMessageIds.add(msgId);
    wrapEl?.classList.add("selected");
  }
  if (selectedMessageIds.size === 0) {
    isSelectionMode = false;
  }
  syncSelectionCheckboxes();
  updateChatActionBar();
}

function parseChatDate(isoString) {
  if (!isoString) return null;
  const raw = String(isoString).trim();
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
  const normalized = hasTz ? raw : raw.replace(" ", "T");
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatChatTime(isoString) {
  const d = parseChatDate(isoString);
  if (!d) {
    return isoString
      ? String(isoString).slice(11, 16)
      : new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
  }
  return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
}

function getDateKey(isoString) {
  const d = parseChatDate(isoString);
  if (!d) return isoString ? String(isoString).slice(0, 10) : "unknown";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDateDivider(isoString) {
  const d = parseChatDate(isoString);
  if (!d) return isoString ? String(isoString).slice(0, 10) : "";

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgDayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((todayStart - msgDayStart) / 86400000);

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";

  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function getRenderedDateKeys(box) {
  const keys = new Set();
  box.querySelectorAll(".chat-date-divider").forEach((el) => {
    if (el.dataset.dateKey) keys.add(el.dataset.dateKey);
  });
  return keys;
}

function getTickMarkup(m) {
  if (!m.mine || m.deleted) return "";
  const readCount = Number(m.readCount || 0);
  const unreadCount = Number(m.unreadCount || 0);

  if (readCount === 0) {
    return ` <span style="color:rgba(255,255,255,0.65);">✓</span>`;
  }
  if (unreadCount === 0) {
    return ` <span style="color:#E9D5FF;font-weight:700;">✓✓</span>`;
  }
  return ` <span style="color:rgba(255,255,255,0.88);">✓✓</span>`;
}

function isLeaveSystemMessage(m) {
  const type = String(m.messageType || m.type || m.senderRole || "").toUpperCase();
  const content = String(m.content || "");
  return type === "SYSTEM" || content.endsWith(" left the group");
}

function scrollToMessage(targetId) {
  const el = document.querySelector(`.chat-msg[data-id="${targetId}"]`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add("selected");
  setTimeout(() => {
    if (!selectedMessageIds.has(Number(targetId))) el.classList.remove("selected");
  }, 1100);
}

function appendChatBubble(m, renderedDateKeys) {
  const box = document.getElementById("chatMessagesBox");
  if (!box) return;

  const msgId = Number(m.messageId);
  if (msgId && getHiddenMessageIds().has(msgId)) return;

  box.querySelector(".loading-state")?.remove();
  if (msgId) messagesById.set(msgId, m);

  const dateKey = getDateKey(m.createdAt);
  if (dateKey !== "unknown" && !renderedDateKeys.has(dateKey)) {
    renderedDateKeys.add(dateKey);
    const divider = document.createElement("div");
    divider.className = "chat-date-divider";
    divider.dataset.dateKey = dateKey;
    divider.textContent = formatDateDivider(m.createdAt);
    box.appendChild(divider);
  }

  if (isLeaveSystemMessage(m)) {
    const pill = document.createElement("div");
    pill.className = "chat-system-msg";
    pill.dataset.id = m.messageId || "";
    pill.textContent = m.content;
    box.appendChild(pill);
    return;
  }

  const row = document.createElement("div");
  row.className = m.mine ? "chat-msg-row mine" : "chat-msg-row other";
  row.dataset.rowId = msgId;

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "chat-select-checkbox";
  checkbox.dataset.id = msgId;
  checkbox.checked = selectedMessageIds.has(msgId);
  checkbox.addEventListener("change", (e) => {
    e.stopPropagation();
    isSelectionMode = true;
    const wrapEl = row.querySelector(".chat-msg");
    toggleMessageSelection(msgId, wrapEl);
  });

  const wrap = document.createElement("div");
  wrap.className = m.mine ? "chat-msg mine" : "chat-msg other";
  wrap.dataset.id = msgId;
  if (selectedMessageIds.has(msgId)) wrap.classList.add("selected");

  if (!m.mine) {
    const sender = document.createElement("div");
    sender.className = "chat-sender";
    sender.textContent = m.senderName || "Member";
    wrap.appendChild(sender);
  }

  if (m.replyToMessageId && m.replyToSnippet) {
    const quote = document.createElement("div");
    quote.style.cssText =
      "font-size:11px;padding:5px 8px;margin-bottom:4px;border-radius:8px;border-left:3px solid #C4B5FD;background:rgba(255,255,255,0.14);cursor:pointer;";
    const quoteSender = document.createElement("div");
    quoteSender.style.fontWeight = "700";
    quoteSender.textContent = m.replyToSenderName || "Member";
    const quoteBody = document.createElement("div");
    quoteBody.textContent = m.replyToSnippet;
    quote.appendChild(quoteSender);
    quote.appendChild(quoteBody);
    quote.addEventListener("click", (e) => {
      e.stopPropagation();
      scrollToMessage(m.replyToMessageId);
    });
    wrap.appendChild(quote);
  }

  const text = document.createElement("div");
  text.className = "chat-text";
  text.textContent = m.content || "";
  wrap.appendChild(text);

  const time = document.createElement("span");
  time.className = "chat-time";
  time.innerHTML = `${formatChatTime(m.createdAt)}${getTickMarkup(m)}`;
  wrap.appendChild(time);

  let holdTimer = null;
  let holdTriggered = false;

  wrap.addEventListener("pointerdown", () => {
    holdTriggered = false;
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      holdTriggered = true;
      isSelectionMode = true;
      toggleMessageSelection(msgId, wrap);
    }, 500);
  });
  ["pointerup", "pointerleave", "pointercancel"].forEach((ev) =>
    wrap.addEventListener(ev, () => clearTimeout(holdTimer))
  );

  wrap.addEventListener("click", () => {
    if (holdTriggered) {
      holdTriggered = false;
      return;
    }
    if (isSelectionMode) {
      toggleMessageSelection(msgId, wrap);
    }
  });

  wrap.addEventListener("dblclick", () => {
    if (isLeftGroup) return;
    isSelectionMode = true;
    selectedMessageIds.clear();
    document.querySelectorAll(".chat-msg.selected").forEach((el) => el.classList.remove("selected"));
    toggleMessageSelection(msgId, wrap);
  });

  if (m.mine) {
    row.appendChild(checkbox);
    row.appendChild(wrap);
  } else {
    row.appendChild(wrap);
    row.appendChild(checkbox);
  }

  box.appendChild(row);
}

async function markMessagesReadIfNeeded(messages) {
  if (isLeftGroup || !messages.length) return;
  const maxId = Math.max(...messages.map((m) => Number(m.messageId || 0)));
  if (maxId <= 0 || maxId <= lastReadSentId) return;
  lastReadSentId = maxId;
  try {
    await apiFetch(`${API_BASE}/groups/${groupId}/messages/read`, {
      method: "POST",
      body: JSON.stringify({ lastReadMessageId: maxId }),
    });
  } catch {}
}

function renderChatMessages(messages, reset = false) {
  const box = document.getElementById("chatMessagesBox");
  if (!box) return;

  const hiddenSet = getHiddenMessageIds();
  const visibleMessages = messages.filter((m) => !hiddenSet.has(Number(m.messageId || 0)));

  if (reset) {
    box.innerHTML = "";
    messagesById.clear();
    lastMessageId = 0;
  }

  if (!visibleMessages.length && !box.querySelector(".chat-msg, .chat-system-msg")) {
    box.innerHTML = `<p class="loading-state">No messages yet. Start the discussion.</p>`;
    return;
  }

  const prevScrollHeight = box.scrollHeight;
  const wasNearBottom = box.scrollTop + box.clientHeight >= prevScrollHeight - 80;
  let appendedNew = false;

  const renderedDateKeys = getRenderedDateKeys(box);

  visibleMessages.forEach((m) => {
    const id = Number(m.messageId || 0);
    if (!id) return;
    messagesById.set(id, m);

    const existingEl = box.querySelector(`.chat-msg[data-id="${id}"]`);
    if (existingEl) {
      const textEl = existingEl.querySelector(".chat-text");
      if (textEl) textEl.textContent = m.content || "";
      const timeEl = existingEl.querySelector(".chat-time");
      if (timeEl && m.mine && !m.deleted) {
        timeEl.innerHTML = `${formatChatTime(m.createdAt)}${getTickMarkup(m)}`;
      }
      const cb = box.querySelector(`.chat-select-checkbox[data-id="${id}"]`);
      if (cb) cb.checked = selectedMessageIds.has(id);
      return;
    }

    if (id > lastMessageId) lastMessageId = id;
    appendChatBubble(m, renderedDateKeys);
    appendedNew = true;
  });

  syncSelectionCheckboxes();

  if (reset || appendedNew || wasNearBottom) {
    box.scrollTop = box.scrollHeight;
  }
  markMessagesReadIfNeeded(messages);
}

async function fetchChatMessages(reset = false) {
  if (!groupId) return;
  try {
    const res = await apiFetch(`${API_BASE}/groups/${groupId}/messages?afterId=0`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = await res.json();
    renderChatMessages(Array.isArray(data) ? data : [], reset);
  } catch {}
}

function startChatPolling() {
  stopChatPolling();
  fetchChatMessages(true);
  if (isLeftGroup) return;
  chatPollTimer = setInterval(() => {
    if (activeTab === "chat" && document.visibilityState === "visible") {
      fetchChatMessages(false);
    }
  }, 3500);
}

function stopChatPolling() {
  if (chatPollTimer) {
    clearInterval(chatPollTimer);
    chatPollTimer = null;
  }
}

document.getElementById("chatEditBtn")?.addEventListener("click", () => {
  const ids = [...selectedMessageIds];
  if (ids.length !== 1 || isLeftGroup) return;
  const msg = messagesById.get(ids[0]);
  if (!msg) return;
  editingMessageId = msg.messageId;
  clearReplyQuote();
  if (chatInput) {
    chatInput.value = msg.content || "";
    chatInput.focus();
  }
  if (chatSendBtn) {
    chatSendBtn.textContent = "✓";
    chatSendBtn.title = "Save Edit";
  }
  clearChatSelection();
});

document.getElementById("chatDeleteBtn")?.addEventListener("click", async () => {
  const ids = [...selectedMessageIds];
  if (!ids.length || isLeftGroup) return;
  const ok = await confirmSheet(
    "Delete for everyone",
    `Delete <b>${ids.length}</b> selected message(s) for everyone in this group?`,
    "Delete for everyone",
    true
  );
  if (!ok) return;

  try {
    const res = await apiFetch(`${API_BASE}/groups/${groupId}/messages/bulk-delete`, {
      method: "POST",
      body: JSON.stringify({ messageIds: ids }),
    });
    if (!res.ok) return showToast(await res.text().catch(() => "Failed to delete messages."), "error");
    const data = await res.json().catch(() => ({}));
    const deleted = Array.isArray(data.deletedIds) ? data.deletedIds : ids;
    deleted.forEach((id) => {
      const el = document.querySelector(`.chat-msg[data-id="${id}"] .chat-text`);
      if (el) el.textContent = "This message was deleted";
      const timeEl = document.querySelector(`.chat-msg[data-id="${id}"] .chat-time`);
      if (timeEl) timeEl.innerHTML = timeEl.textContent.replace(/\s*✓+$/, "");
      const cached = messagesById.get(Number(id));
      if (cached) cached.deleted = true;
    });
    clearChatSelection();
    showToast("Deleted for everyone");
  } catch {
    showToast("Network error while deleting messages.", "error");
  }
});

document.getElementById("chatCloseBtn")?.addEventListener("click", () => {
  editingMessageId = null;
  if (chatSendBtn) {
    chatSendBtn.textContent = "➤";
    chatSendBtn.title = "Send";
  }
  clearChatSelection();
});

document.getElementById("chatForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (isLeftGroup) return showToast("You left this group.", "error");
  const msg = chatInput?.value.trim() || "";
  if (!msg) return;

  const token = getToken();
  if (!token) return;

  try {
    if (editingMessageId) {
      const res = await apiFetch(`${API_BASE}/groups/${groupId}/messages/${editingMessageId}`, {
        method: "PATCH",
        body: JSON.stringify({ content: msg }),
      });
      if (!res.ok) return showToast(await res.text().catch(() => "Failed to update message."), "error");

      const el = document.querySelector(`.chat-msg[data-id="${editingMessageId}"] .chat-text`);
      if (el) el.textContent = msg;

      editingMessageId = null;
      if (chatSendBtn) {
        chatSendBtn.textContent = "➤";
        chatSendBtn.title = "Send";
      }
      if (chatInput) chatInput.value = "";
      clearChatSelection();
      showToast("Message updated");
    } else {
      const payload = { content: msg };
      if (replyTargetMessage?.messageId) {
        payload.replyToMessageId = replyTargetMessage.messageId;
      }
      const res = await apiFetch(`${API_BASE}/groups/${groupId}/messages`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (!res.ok) return showToast(await res.text().catch(() => "Failed to send message."), "error");

      if (chatInput) chatInput.value = "";
      clearReplyQuote();
      await fetchChatMessages(false);
    }
  } catch {
    showToast("Network error.", "error");
  }
});

async function settleGroupCycle() {
  if (!groupId || isSettling || isLeftGroup) return;
  const ok = await confirmSheet(
    "Settle Cycle",
    "Settle this cycle, reset active totals to 0, and email the main PDF report to all group members?",
    "Settle & Email PDF",
    false
  );
  if (!ok) return;

  isSettling = true;
  const btn = document.getElementById("paySettleBtn") || document.getElementById("settleBtn");
  if (btn) btn.disabled = true;

  try {
    const res = await apiFetch(`${API_BASE}/groups/${groupId}/settle`, {
      method: "POST",
      cache: "no-store",
    });
    const raw = await res.text();
    if (!res.ok) {
      showToast(raw || "Failed to settle group.", "error");
      return;
    }

    fundsCache = [];
    expensesCache = [];
    selectedFund = null;
    selectedExpense = null;
    fundBar?.classList.add("hidden");
    expenseBar?.classList.add("hidden");

    sessionStorage.removeItem("PaisaCircle_funds_cache_" + groupId);
    sessionStorage.removeItem("PaisaCircle_expenses_cache_" + groupId);

    await refreshFinanceData();

    let message = "Cycle settled and PDF emailed.";
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.message) message = parsed.message;
    } catch {}
    showToast(message);
  } catch {
    showToast("Network error while settling cycle.", "error");
  } finally {
    isSettling = false;
    if (btn) btn.disabled = false;
  }
}

document.getElementById("paySettleBtn")?.addEventListener("click", settleGroupCycle);
document.getElementById("settleBtn")?.addEventListener("click", settleGroupCycle);

async function downloadGroupPdf() {
  const token = getToken();
  if (!token) return;

  try {
    const res = await apiFetch(`${API_BASE}/groups/${groupId}/report/pdf`);
    if (!res.ok) return showToast("Failed to download PDF.", "error");

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `PaisaCircle-group-${groupId}-report.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("PDF downloaded");
  } catch {
    showToast("Network error while downloading PDF.", "error");
  }
}

document.getElementById("downloadPdfLink")?.addEventListener("click", (e) => {
  e.preventDefault();
  downloadGroupPdf();
});

document.getElementById("payPdfBtn")?.addEventListener("click", downloadGroupPdf);

window.addEventListener("pageshow", (event) => {
  if (!groupId) return;
  if (!getToken()) return;
  if (event.persisted || activeTab !== "chat") {
    refreshFinanceData();
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && groupId && !isLeftGroup) {
    if (!getToken()) return;
    if (activeTab === "chat") fetchChatMessages(false);
    else refreshFinanceData();
  }
});

if (!groupId) {
  window.location.replace("dashboard.html");
} else if (getToken()) {
  const savedMode = sessionStorage.getItem(getPaisaCircleModeKey()) === "on";
  setPaisaCircleMode(savedMode);
  ensureChatExtras();
  attachLinks();
  loadData().then(() => {
    const tab = params.get("tab");
    switchTab(tab || "chat");
    startBackgroundSync();
  });
}