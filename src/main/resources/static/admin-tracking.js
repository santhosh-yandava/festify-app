const API_BASE = "/api";
const TOKEN_KEY = "PaisaCircle_jwt_token";
const USER_KEY = "PaisaCircle_user_data";

const params = new URLSearchParams(window.location.search);
const groupId = params.get("groupId");

const trackingAlert = document.getElementById("trackingAlert");
const backToGroupBtn = document.getElementById("backToGroupBtn");
const trackingListView = document.getElementById("trackingListView");
const adminBreakdownView = document.getElementById("adminBreakdownView");
const adminTrackingBody = document.getElementById("adminTrackingBody");
const contributionsBody = document.getElementById("contributionsBody");
const expensesBody = document.getElementById("expensesBody");
const selectedAdminBadge = document.getElementById("selectedAdminBadge");
const backToTrackingBtn = document.getElementById("backToTrackingBtn");
const settleReportBtn = document.getElementById("settleReportBtn");
const settleConfirmCard = document.getElementById("settleConfirmCard");
const confirmSettleBtn = document.getElementById("confirmSettleBtn");
const cancelSettleBtn = document.getElementById("cancelSettleBtn");
const settleFooter = document.getElementById("settleFooter");

function showAlert(type, message) {
  if (!trackingAlert) return;
  trackingAlert.textContent = message;
  trackingAlert.className = `alert ${type}`;
  trackingAlert.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function clearAlert() {
  if (!trackingAlert) return;
  trackingAlert.textContent = "";
  trackingAlert.className = "alert hidden";
}

function clearAuthAndRedirect() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem("token");
  localStorage.removeItem("jwtToken");
  localStorage.removeItem("PaisaCircle_guest_mode");
  if (!window.location.pathname.endsWith("/login.html")) {
    window.location.replace("login.html");
  }
}

function isTokenExpired(token) {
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
  const token =
    localStorage.getItem(TOKEN_KEY) ||
    localStorage.getItem("token") ||
    localStorage.getItem("jwtToken") ||
    "";
  if (!token || isTokenExpired(token)) {
    clearAuthAndRedirect();
    return "";
  }
  return token;
}

function authHeaders() {
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;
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
    clearAuthAndRedirect();
    throw new Error("Unauthorized");
  }
  return res;
}

function getCurrentUserId() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.userId != null ? Number(parsed.userId) : null;
  } catch {
    return null;
  }
}

function formatINR(val) {
  const num = Number(val || 0);
  return `₹ ${num.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function formatDate(isoDate) {
  if (!isoDate) return "-";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return String(isoDate);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function escapeHtml(text) {
  if (text == null) return "";
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function loadAdminTrackingList() {
  adminTrackingBody.innerHTML = `<tr><td colspan="4" class="empty-cell">Loading admins...</td></tr>`;
  try {
    const res = await apiFetch(`${API_BASE}/groups/${groupId}/admin-tracking`, {
      cache: "no-store",
    });
    if (!res.ok) {
      adminTrackingBody.innerHTML = `<tr><td colspan="4" class="empty-cell">Unable to load admin tracking data.</td></tr>`;
      return;
    }
    const admins = await res.json();
    if (!admins.length) {
      adminTrackingBody.innerHTML = `<tr><td colspan="4" class="empty-cell">No admins found.</td></tr>`;
      return;
    }

    adminTrackingBody.innerHTML = "";
    admins.forEach((a) => {
      const tr = document.createElement("tr");
      tr.className = "clickable-row";

      const remainNum = Number(a.remainingBalance || 0);
      const remainClass = remainNum < 0 ? "amount-red" : "amount-green";

      tr.innerHTML = `
        <td class="name-cell">${escapeHtml(a.username || "Admin")}</td>
        <td class="amount-green">${formatINR(a.totalContribution)}</td>
        <td class="amount-red">${formatINR(a.totalExpenses)}</td>
        <td class="${remainClass}">${formatINR(remainNum)}</td>
      `;

      tr.addEventListener("click", () => openAdminBreakdown(a.userId, a.username));
      adminTrackingBody.appendChild(tr);
    });
  } catch (err) {
    if (err.message === "Unauthorized" || err.message === "Session expired") return;
    adminTrackingBody.innerHTML = `<tr><td colspan="4" class="empty-cell">Network error.</td></tr>`;
  }
}

async function openAdminBreakdown(adminUserId, adminUsername) {
  clearAlert();
  settleConfirmCard?.classList.add("hidden");
  trackingListView.classList.add("hidden");
  settleFooter.classList.add("hidden");
  adminBreakdownView.classList.remove("hidden");
  selectedAdminBadge.textContent = adminUsername || "Admin";

  contributionsBody.innerHTML = `<tr><td colspan="5" class="empty-cell">Loading...</td></tr>`;
  expensesBody.innerHTML = `<tr><td colspan="4" class="empty-cell">Loading...</td></tr>`;

  try {
    const res = await apiFetch(`${API_BASE}/groups/${groupId}/admin-tracking/${adminUserId}`, {
      cache: "no-store",
    });
    if (!res.ok) {
      contributionsBody.innerHTML = `<tr><td colspan="5" class="empty-cell">Failed to load.</td></tr>`;
      expensesBody.innerHTML = `<tr><td colspan="4" class="empty-cell">Failed to load.</td></tr>`;
      return;
    }

    const data = await res.json();
    const myId = getCurrentUserId();
    const fromLabel = myId != null && Number(data.adminUserId) === myId
      ? "You"
      : (data.adminUsername || "Admin");

    const contribs = Array.isArray(data.contributions) ? data.contributions : [];
    if (!contribs.length) {
      contributionsBody.innerHTML = `<tr><td colspan="5" class="empty-cell">No contributions collected.</td></tr>`;
    } else {
      contributionsBody.innerHTML = contribs
        .map(
          (c) => `
          <tr>
            <td class="name-cell">${escapeHtml(c.contributorName || "-")}</td>
            <td class="amount-green">${formatINR(c.amount)}</td>
            <td>${escapeHtml(c.itemDescription || "-")}</td>
            <td class="from-cell">${escapeHtml(fromLabel)}</td>
            <td class="date-cell">${formatDate(c.date)}</td>
          </tr>
        `
        )
        .join("");
    }

    const expenses = Array.isArray(data.expenses) ? data.expenses : [];
    if (!expenses.length) {
      expensesBody.innerHTML = `<tr><td colspan="4" class="empty-cell">No expenses added.</td></tr>`;
    } else {
      expensesBody.innerHTML = expenses
        .map(
          (e) => `
          <tr>
            <td class="name-cell">${escapeHtml(e.itemName || "-")}</td>
            <td class="amount-red">${formatINR(e.amount)}</td>
            <td class="from-cell">${escapeHtml(fromLabel)}</td>
            <td class="date-cell">${formatDate(e.date)}</td>
          </tr>
        `
        )
        .join("");
    }
  } catch (err) {
    if (err.message === "Unauthorized" || err.message === "Session expired") return;
    contributionsBody.innerHTML = `<tr><td colspan="5" class="empty-cell">Network error.</td></tr>`;
    expensesBody.innerHTML = `<tr><td colspan="4" class="empty-cell">Network error.</td></tr>`;
  }
}

async function downloadPdfReport() {
  const res = await apiFetch(`${API_BASE}/groups/${groupId}/report/pdf`, {
    method: "GET",
  });
  if (!res.ok) {
    throw new Error("Failed to download PDF report.");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `PaisaCircle-group-${groupId}-report.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

backToTrackingBtn.addEventListener("click", () => {
  adminBreakdownView.classList.add("hidden");
  trackingListView.classList.remove("hidden");
  settleFooter.classList.remove("hidden");
});

settleReportBtn.addEventListener("click", () => {
  clearAlert();
  settleConfirmCard?.classList.remove("hidden");
});

cancelSettleBtn?.addEventListener("click", () => {
  settleConfirmCard?.classList.add("hidden");
});

confirmSettleBtn?.addEventListener("click", async () => {
  clearAlert();
  settleConfirmCard?.classList.add("hidden");
  settleReportBtn.disabled = true;
  const oldText = settleReportBtn.textContent;
  settleReportBtn.textContent = "SETTLING...";

  try {
    const settleRes = await apiFetch(`${API_BASE}/groups/${groupId}/settle`, {
      method: "POST",
      cache: "no-store",
    });
    if (!settleRes.ok) {
      const raw = await settleRes.text().catch(() => "");
      let msg = "Failed to settle group.";
      try {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.message) msg = parsed.message;
      } catch {
        if (raw) msg = raw;
      }
      showAlert("error", msg);
      return;
    }

    await downloadPdfReport().catch(() => {});
    showAlert("success", "Settled! Active totals reset to 0 and main PDF emailed to members.");
    await loadAdminTrackingList();
  } catch (err) {
    if (err.message === "Unauthorized" || err.message === "Session expired") return;
    showAlert("error", err.message || "Error during settlement.");
  } finally {
    settleReportBtn.disabled = false;
    settleReportBtn.textContent = oldText;
  }
});

if (!groupId) {
  window.location.replace("dashboard.html");
} else if (getToken()) {
  if (backToGroupBtn) {
    backToGroupBtn.href = `group-detail.html?groupId=${encodeURIComponent(groupId)}`;
  }
  loadAdminTrackingList();
}