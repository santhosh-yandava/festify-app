const API_BASE = "http://localhost:8080/api";
const TOKEN_KEY = "festify_jwt_token";

const params = new URLSearchParams(window.location.search);
const groupId = params.get("groupId");
const editId = params.get("editId");

const form = document.getElementById("addExpenseForm");
const submitBtn = document.getElementById("submitExpenseBtn");
const backBtn = document.querySelector(".back-btn");
const groupBadge = document.getElementById("groupNameBadge");
const dateInput = document.getElementById("expenseDate");
const headingEl = document.querySelector(".hero-text h1");

function getAuthToken() {
  return (
    localStorage.getItem(TOKEN_KEY) ||
    localStorage.getItem("token") ||
    localStorage.getItem("jwtToken") ||
    ""
  );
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
  window.location.href = "dashboard.html";
} else {
  if (backBtn) backBtn.setAttribute("href", getGroupDetailUrl());
  if (groupBadge) {
    groupBadge.textContent =
      sessionStorage.getItem("festify_group_name_" + groupId) || `Group #${groupId}`;
  }

  if (editId) {
    if (headingEl) headingEl.textContent = "Update Expense";
    if (submitBtn) submitBtn.textContent = "UPDATE EXPENSE";

    const cached = JSON.parse(sessionStorage.getItem("festify_edit_expense_" + groupId) || "null");
    if (cached && String(cached.expenseId) === String(editId)) {
      document.getElementById("itemName").value = cached.itemName || "";
      document.getElementById("amount").value = cached.amount ?? "";
      if (dateInput && cached.expenseDate) {
        dateInput.value = String(cached.expenseDate).slice(0, 10);
      }
    }
  } else {
    setDefaultTodayDate();
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const itemName = document.getElementById("itemName").value.trim();
  const amount = Number(document.getElementById("amount").value);
  const expenseDate = dateInput ? dateInput.value : "";

  if (!itemName) return alert("Please enter expense item name.");
  if (Number.isNaN(amount) || amount <= 0) {
    return alert("Please enter a valid expense amount greater than 0.");
  }
  if (!expenseDate) return alert("Please select expense date.");

  submitBtn.disabled = true;
  submitBtn.textContent = editId ? "UPDATING..." : "SAVING...";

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

    if (!res.ok) {
      const errText = await res.text();
      alert(errText || "Could not save expense. Only admins can manage expenses.");
      submitBtn.disabled = false;
      submitBtn.textContent = editId ? "UPDATE EXPENSE" : "SUBMIT EXPENSE";
      return;
    }

    sessionStorage.removeItem("festify_edit_expense_" + groupId);
    window.location.href = getGroupDetailUrl();
  } catch {
    alert("Network error while saving expense.");
    submitBtn.disabled = false;
    submitBtn.textContent = editId ? "UPDATE EXPENSE" : "SUBMIT EXPENSE";
  }
});