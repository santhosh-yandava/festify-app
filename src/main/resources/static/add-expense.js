const API_BASE = "/api";
const TOKEN_KEY = "PaisaCircle_jwt_token";
const USER_KEY = "PaisaCircle_user_data";

const params = new URLSearchParams(window.location.search);
const groupId = params.get("groupId");
const editId = params.get("editId");

const form = document.getElementById("addExpenseForm");
const submitBtn = document.getElementById("submitExpenseBtn");
const backBtn = document.querySelector(".back-btn");
const groupBadge = document.getElementById("groupNameBadge");
const dateInput = document.getElementById("expenseDate");
const headingEl = document.querySelector(".hero-text h1");
const alertEl = document.getElementById("expenseAlert");

function showAlert(type, message) {
  if (!alertEl) return;
  alertEl.textContent = message;
  alertEl.className = `alert ${type}`;
  alertEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function clearAlert() {
  if (!alertEl) return;
  alertEl.textContent = "";
  alertEl.className = "alert hidden";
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

function getAuthToken() {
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
  const token = getAuthToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

function getGroupDetailUrl() {
  return `group-detail.html?groupId=${encodeURIComponent(groupId)}&tab=expense`;
}

function setDefaultTodayDate() {
  if (!dateInput || dateInput.value) return;
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  dateInput.value = `${yyyy}-${mm}-${dd}`;
}

if (!groupId) {
  window.location.replace("dashboard.html");
} else if (getAuthToken()) {
  if (backBtn) backBtn.setAttribute("href", getGroupDetailUrl());
  if (groupBadge) {
    groupBadge.textContent =
      sessionStorage.getItem("PaisaCircle_group_name_" + groupId) || `Group #${groupId}`;
  }

  if (editId) {
    if (headingEl) headingEl.textContent = "Update Expense";
    if (submitBtn) submitBtn.textContent = "UPDATE EXPENSE";

    const cached = JSON.parse(sessionStorage.getItem("PaisaCircle_edit_expense_" + groupId) || "null");
    if (cached && String(cached.expenseId) === String(editId)) {
      const itemEl = document.getElementById("itemName");
      const amountEl = document.getElementById("amount");
      if (itemEl) itemEl.value = cached.itemName || "";
      if (amountEl) amountEl.value = cached.amount ?? "";
      if (dateInput && cached.expenseDate) {
        dateInput.value = String(cached.expenseDate).slice(0, 10);
      }
    }
  } else {
    setDefaultTodayDate();
  }
}

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearAlert();

  const itemName = document.getElementById("itemName")?.value.trim() || "";
  const amount = Number(document.getElementById("amount")?.value);
  const expenseDate = dateInput ? dateInput.value : "";

  if (!itemName) {
    showAlert("error", "Please enter expense item name.");
    return;
  }
  if (Number.isNaN(amount) || amount <= 0) {
    showAlert("error", "Please enter a valid expense amount greater than 0.");
    return;
  }
  if (!expenseDate) {
    showAlert("error", "Please select expense date.");
    return;
  }

  const token = getAuthToken();
  if (!token) return;

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = editId ? "UPDATING..." : "SAVING...";
  }

  try {
    const url = editId
      ? `${API_BASE}/groups/${groupId}/expenses/${encodeURIComponent(editId)}`
      : `${API_BASE}/groups/${groupId}/expenses`;
    const method = editId ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: authHeaders(),
      body: JSON.stringify({ itemName, amount, expenseDate }),
    });

    if (res.status === 401) {
      clearAuthAndRedirect();
      return;
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      let msg = "Could not save expense. Only admins can manage expenses.";
      try {
        const parsed = JSON.parse(errText);
        if (parsed && parsed.message) msg = parsed.message;
      } catch {
        if (errText) msg = errText;
      }
      showAlert("error", msg);
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = editId ? "UPDATE EXPENSE" : "SUBMIT EXPENSE";
      }
      return;
    }

    sessionStorage.removeItem("PaisaCircle_edit_expense_" + groupId);
    showAlert("success", editId ? "Expense updated! Redirecting..." : "Expense added! Redirecting...");

    setTimeout(() => {
      window.location.replace(getGroupDetailUrl());
    }, 600);
  } catch {
    showAlert("error", "Network error while saving expense.");
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = editId ? "UPDATE EXPENSE" : "SUBMIT EXPENSE";
    }
  }
});