const API_BASE = "http://localhost:8080/api";
const TOKEN_KEY = "festify_jwt_token";
const USER_KEY = "festify_user_data";

const params = new URLSearchParams(window.location.search);
const groupId = params.get("groupId");

const backToGroupBtn = document.getElementById("backToGroupBtn");
const trackingListView = document.getElementById("trackingListView");
const adminBreakdownView = document.getElementById("adminBreakdownView");
const adminTrackingBody = document.getElementById("adminTrackingBody");
const contributionsBody = document.getElementById("contributionsBody");
const expensesBody = document.getElementById("expensesBody");
const selectedAdminBadge = document.getElementById("selectedAdminBadge");
const backToTrackingBtn = document.getElementById("backToTrackingBtn");
const settleReportBtn = document.getElementById("settleReportBtn");
const settleFooter = document.getElementById("settleFooter");

function getToken() {
  return (
    localStorage.getItem(TOKEN_KEY) ||
    localStorage.getItem("token") ||
    localStorage.getItem("jwtToken") ||
    ""
  );
}

function authHeaders() {
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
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
    const res = await fetch(`${API_BASE}/groups/${groupId}/admin-tracking`, {
      headers: authHeaders(),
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
    adminTrackingBody.innerHTML = `<tr><td colspan="4" class="empty-cell">Network error.</td></tr>`;
  }
}

async function openAdminBreakdown(adminUserId, adminUsername) {
  trackingListView.classList.add("hidden");
  settleFooter.classList.add("hidden");
  adminBreakdownView.classList.remove("hidden");
  selectedAdminBadge.textContent = adminUsername || "Admin";

  contributionsBody.innerHTML = `<tr><td colspan="5" class="empty-cell">Loading...</td></tr>`;
  expensesBody.innerHTML = `<tr><td colspan="4" class="empty-cell">Loading...</td></tr>`;

  try {
    const res = await fetch(`${API_BASE}/groups/${groupId}/admin-tracking/${adminUserId}`, {
      headers: authHeaders(),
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
    contributionsBody.innerHTML = `<tr><td colspan="5" class="empty-cell">Network error.</td></tr>`;
    expensesBody.innerHTML = `<tr><td colspan="4" class="empty-cell">Network error.</td></tr>`;
  }
}

async function downloadPdfReport() {
  const res = await fetch(`${API_BASE}/groups/${groupId}/report/pdf`, {
    method: "GET",
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) {
    throw new Error("Failed to download PDF report.");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `festify-group-${groupId}-report.pdf`;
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

settleReportBtn.addEventListener("click", async () => {
  const ok = confirm(
    "Settle this cycle, reset active totals to 0, and email the main PDF report to all group members?"
  );
  if (!ok) return;

  settleReportBtn.disabled = true;
  const oldText = settleReportBtn.textContent;
  settleReportBtn.textContent = "SETTLING...";

  try {
    const settleRes = await fetch(`${API_BASE}/groups/${groupId}/settle`, {
      method: "POST",
      headers: authHeaders(),
    });
    if (!settleRes.ok) {
      const msg = await settleRes.text().catch(() => "Failed to settle group.");
      alert(msg);
      return;
    }

    await downloadPdfReport().catch(() => {});
    alert("Settled! Active totals reset to 0 and main PDF emailed to members.");
    await loadAdminTrackingList();
  } catch (err) {
    alert(err.message || "Error during settlement.");
  } finally {
    settleReportBtn.disabled = false;
    settleReportBtn.textContent = oldText;
  }
});

if (!groupId) {
  window.location.href = "dashboard.html";
} else {
  if (backToGroupBtn) {
    backToGroupBtn.href = `group-detail.html?groupId=${encodeURIComponent(groupId)}`;
  }
  loadAdminTrackingList();
}