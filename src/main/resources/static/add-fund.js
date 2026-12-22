const API_BASE = "http://localhost:8080/api";
const TOKEN_KEY = "PaisaCircle_jwt_token";

const params = new URLSearchParams(window.location.search);
const groupId = params.get("groupId");
const editId = params.get("editId");

const form = document.getElementById("addFundForm");
const submitBtn = document.getElementById("submitFundBtn");
const backBtn = document.querySelector(".back-btn");
const groupBadge = document.getElementById("groupNameBadge");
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
  return `group-detail.html?groupId=${encodeURIComponent(groupId)}&tab=funds`;
}

if (!groupId) {
  window.location.href = "dashboard.html";
} else {
  if (backBtn) backBtn.setAttribute("href", getGroupDetailUrl());
  if (groupBadge) {
    groupBadge.textContent =
      sessionStorage.getItem("PaisaCircle_group_name_" + groupId) || `Group #${groupId}`;
  }

  if (editId) {
    if (headingEl) headingEl.textContent = "Update Contribution";
    if (submitBtn) submitBtn.textContent = "UPDATE RECORD";

    const cached = JSON.parse(sessionStorage.getItem("PaisaCircle_edit_fund_" + groupId) || "null");
    if (cached && String(cached.fundId) === String(editId)) {
      document.getElementById("contributorName").value = cached.contributorName || "";
      document.getElementById("cashAmount").value = cached.cashAmount ?? "";
      document.getElementById("itemDescription").value = cached.itemDescription || "";
    }
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const contributorName = document.getElementById("contributorName").value.trim();
  const rawCash = document.getElementById("cashAmount").value;
  const itemDescription = document.getElementById("itemDescription").value.trim();
  const cashAmount = rawCash === "" ? 0 : Number(rawCash);

  if (!contributorName) return alert("Please enter contributor full name.");
  if (Number.isNaN(cashAmount) || cashAmount < 0) return alert("Cash amount cannot be negative.");
  if (cashAmount === 0 && !itemDescription) {
    return alert("Please enter either cash amount or item/goods.");
  }

  submitBtn.disabled = true;
  submitBtn.textContent = editId ? "UPDATING..." : "SAVING...";

  try {
    const url = editId
      ? `${API_BASE}/groups/${groupId}/funds/${encodeURIComponent(editId)}`
      : `${API_BASE}/groups/${groupId}/funds`;
    const method = editId ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: authHeaders(),
      body: JSON.stringify({
        contributorName,
        cashAmount,
        itemDescription: itemDescription || null,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      alert(errText || "Could not save contribution. Only admins can manage funds.");
      submitBtn.disabled = false;
      submitBtn.textContent = editId ? "UPDATE RECORD" : "SUBMIT RECORD";
      return;
    }

    sessionStorage.removeItem("PaisaCircle_edit_fund_" + groupId);
    window.location.href = getGroupDetailUrl();
  } catch {
    alert("Network error while saving contribution.");
    submitBtn.disabled = false;
    submitBtn.textContent = editId ? "UPDATE RECORD" : "SUBMIT RECORD";
  }
});