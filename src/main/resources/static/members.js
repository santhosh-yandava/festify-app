const API_BASE = "/api";
const SEARCH_API_URL = `${API_BASE}/auth/search`;
const TOKEN_KEY = "PaisaCircle_jwt_token";
const USER_KEY = "PaisaCircle_user_data";

const params = new URLSearchParams(window.location.search);
const groupId = params.get("groupId");

// Alert & Inline Confirm Elements
const membersAlert = document.getElementById("membersAlert");
const removeMemberConfirmBox = document.getElementById("removeMemberConfirmBox");
const removeMemberConfirmText = document.getElementById("removeMemberConfirmText");
const confirmRemoveMemberBtn = document.getElementById("confirmRemoveMemberBtn");
const cancelRemoveMemberBtn = document.getElementById("cancelRemoveMemberBtn");
const exitGroupConfirmBox = document.getElementById("exitGroupConfirmBox");
const exitGroupConfirmText = document.getElementById("exitGroupConfirmText");
const confirmExitGroupBtn = document.getElementById("confirmExitGroupBtn");
const cancelExitGroupBtn = document.getElementById("cancelExitGroupBtn");

// Header & Group Info Elements
const backBtn = document.getElementById("backBtn");
const groupAvatarEl = document.getElementById("groupAvatar");
const groupTitleEl = document.getElementById("groupTitle");
const groupSubtitleEl = document.getElementById("groupSubtitle");
const participantsCountEl = document.getElementById("participantsCount");

// Edit Name Elements
const groupNameDisplayRow = document.getElementById("groupNameDisplayRow");
const editNameBtn = document.getElementById("editNameBtn");
const editNameBox = document.getElementById("editNameBox");
const groupNameInput = document.getElementById("groupNameInput");
const saveNameBtn = document.getElementById("saveNameBtn");
const cancelNameBtn = document.getElementById("cancelNameBtn");

// Add Members Elements
const toggleAddBtn = document.getElementById("toggleAddBtn");
const addMembersDrawer = document.getElementById("addMembersDrawer");
const memberSearchInput = document.getElementById("memberSearchInput");
const confirmAddMembersBtn = document.getElementById("confirmAddMembersBtn");
const memberSearchResults = document.getElementById("memberSearchResults");

// Admin Tracking Link
const adminTrackingLink = document.getElementById("adminTrackingLink");

// Members List & Exit Elements
const membersListEl = document.getElementById("membersList");
const exitGroupBtn = document.getElementById("exitGroupBtn");

// Long-Press Action Sheet Elements
const actionSheetBackdrop = document.getElementById("actionSheetBackdrop");
const sheetMemberNameEl = document.getElementById("sheetMemberName");
const sheetMemberRoleEl = document.getElementById("sheetMemberRole");
const sheetOptionsEl = document.getElementById("sheetOptions");
const closeSheetBtn = document.getElementById("closeSheetBtn");

let currentRole = "MEMBER";
let currentGroupName = "";
let membersCache = [];
let searchResults = [];
let selectedUserIds = new Set();
let searchTimer = null;
let pendingRemoveTarget = null;
let alertTimer = null;

function showAlert(type, message) {
  if (!membersAlert) return;
  membersAlert.textContent = message;
  membersAlert.className = `alert ${type}`;
  membersAlert.scrollIntoView({ behavior: "smooth", block: "nearest" });
  clearTimeout(alertTimer);
  alertTimer = setTimeout(() => {
    membersAlert.className = "alert hidden";
  }, 3500);
}

function clearAlert() {
  if (!membersAlert) return;
  membersAlert.textContent = "";
  membersAlert.className = "alert hidden";
}

function clearAuthAndRedirect() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem("token");
  localStorage.removeItem("jwtToken");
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
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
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

function applyPageRole(role) {
  const normalized = String(role || "MEMBER").toUpperCase() === "ADMIN" ? "ADMIN" : "MEMBER";
  currentRole = normalized;
  document.body.dataset.role = normalized === "ADMIN" ? "admin" : "member";
  if (groupId) {
    sessionStorage.setItem("PaisaCircle_group_role_" + groupId, normalized);
  }
}

function updateGroupHeaderUI() {
  const displayName = currentGroupName || `Group #${groupId}`;
  if (groupTitleEl) groupTitleEl.textContent = displayName;
  if (groupAvatarEl) groupAvatarEl.textContent = displayName.charAt(0).toUpperCase() || "G";

  const count = membersCache.length;
  if (participantsCountEl) participantsCountEl.textContent = String(count);
  if (groupSubtitleEl) {
    groupSubtitleEl.textContent = `Group · ${count} ${count === 1 ? "participant" : "participants"}`;
  }
  if (groupId) {
    sessionStorage.setItem("PaisaCircle_group_name_" + groupId, displayName);
  }
}

async function parseErrorMessage(res, fallback) {
  const text = await res.text().catch(() => "");
  if (!text) return fallback;
  try {
    const json = JSON.parse(text);
    return json.message || fallback;
  } catch {
    return text;
  }
}

// 1. Load Group Details & Members
async function loadGroupInfo() {
  const cachedName = sessionStorage.getItem("PaisaCircle_group_name_" + groupId);
  if (cachedName) {
    currentGroupName = cachedName;
    updateGroupHeaderUI();
  }

  try {
    const res = await apiFetch(`${API_BASE}/groups/${groupId}`);
    if (res.ok) {
      const data = await res.json();
      currentGroupName = data.groupName || data.name || currentGroupName || `Group #${groupId}`;
      const roleVal = data.currentUserRole || data.role || data.memberRole || "MEMBER";
      applyPageRole(roleVal);
      updateGroupHeaderUI();
    }
  } catch (err) {
    console.error("Failed to load group info:", err);
  }
}

async function loadMembers() {
  if (!membersListEl) return;
  membersListEl.innerHTML = `<li class="member-row"><div class="member-meta"><span class="member-name">Loading participants...</span></div></li>`;

  try {
    const res = await apiFetch(`${API_BASE}/groups/${groupId}/members`);
    if (!res.ok) {
      const msg = await parseErrorMessage(res, "Unable to load group members.");
      membersListEl.innerHTML = `<li class="member-row"><div class="member-meta"><span class="member-name">${escapeHtml(msg)}</span></div></li>`;
      return;
    }

    membersCache = await res.json();

    const myId = getCurrentUserId();
    if (myId != null) {
      const me = membersCache.find((m) => Number(m.userId) === myId);
      if (me && me.role) {
        applyPageRole(me.role);
      }
    }

    updateGroupHeaderUI();
    renderMembersList();
  } catch (err) {
    if (err.message === "Unauthorized" || err.message === "Session expired") return;
    console.error("Error loading members:", err);
    membersListEl.innerHTML = `<li class="member-row"><div class="member-meta"><span class="member-name">Error loading participants.</span></div></li>`;
  }
}

function renderMembersList() {
  if (!membersListEl) return;

  if (!membersCache.length) {
    membersListEl.innerHTML = `<li class="member-row"><div class="member-meta"><span class="member-name">No participants in this group.</span></div></li>`;
    return;
  }

  // Always keep ADMINs on top, sorted alphabetically within each role
  const sortedMembers = [...membersCache].sort((a, b) => {
    const aAdmin = String(a.role || "MEMBER").toUpperCase() === "ADMIN" ? 0 : 1;
    const bAdmin = String(b.role || "MEMBER").toUpperCase() === "ADMIN" ? 0 : 1;
    if (aAdmin !== bAdmin) return aAdmin - bAdmin;

    const nameA = String(a.username || "").toLowerCase();
    const nameB = String(b.username || "").toLowerCase();
    return nameA.localeCompare(nameB);
  });

  membersListEl.innerHTML = "";

  sortedMembers.forEach((member) => {
    const li = document.createElement("li");
    li.className = "member-row";

    const roleUpper = String(member.role || "MEMBER").toUpperCase();
    const isAdmin = roleUpper === "ADMIN";
    const initial = (member.username || "U").charAt(0).toUpperCase();

    li.innerHTML = `
      <div class="member-left">
        <div class="member-avatar">${escapeHtml(initial)}</div>
        <div class="member-meta">
          <span class="member-name">${escapeHtml(member.username || "User")}</span>
        </div>
      </div>
      <span class="role-badge ${isAdmin ? "admin" : "member"}">${isAdmin ? "Group admin" : "Member"}</span>
    `;

    let pressTimer = null;
    let longPressed = false;

    const startPress = () => {
      longPressed = false;
      pressTimer = setTimeout(() => {
        longPressed = true;
        openMemberActionSheet(member);
      }, 500);
    };

    const cancelPress = () => {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
    };

    li.addEventListener("pointerdown", (e) => {
      if (e.button === 2) return;
      startPress();
    });
    li.addEventListener("pointerup", cancelPress);
    li.addEventListener("pointerleave", cancelPress);
    li.addEventListener("pointercancel", cancelPress);

    li.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      cancelPress();
      openMemberActionSheet(member);
    });

    li.addEventListener("click", () => {
      if (longPressed) {
        longPressed = false;
        return;
      }
      if (currentRole === "ADMIN") {
        openMemberActionSheet(member);
      }
    });

    membersListEl.appendChild(li);
  });
}

// 2. Action Sheet (Make group admin / Make group member / Remove from group)
function openMemberActionSheet(member) {
  const myId = getCurrentUserId();
  const isSelf = myId != null && Number(member.userId) === myId;
  const roleUpper = String(member.role || "MEMBER").toUpperCase();

  sheetMemberNameEl.textContent = member.username || "Member";
  sheetMemberRoleEl.textContent = roleUpper === "ADMIN" ? "Current role: Group admin" : "Current role: Member";
  sheetOptionsEl.innerHTML = "";

  if (isSelf) {
    const leaveOpt = document.createElement("button");
    leaveOpt.type = "button";
    leaveOpt.className = "sheet-option-btn danger";
    leaveOpt.textContent = "Exit group";
    leaveOpt.addEventListener("click", () => {
      closeActionSheet();
      openExitConfirm();
    });
    sheetOptionsEl.appendChild(leaveOpt);
  } else if (currentRole === "ADMIN") {
    const roleBtn = document.createElement("button");
    roleBtn.type = "button";
    roleBtn.className = "sheet-option-btn";

    if (roleUpper === "ADMIN") {
      roleBtn.textContent = "Make group member";
      roleBtn.addEventListener("click", () => {
        closeActionSheet();
        handleChangeRole(member.userId, "MEMBER");
      });
    } else {
      roleBtn.textContent = "Make group admin";
      roleBtn.addEventListener("click", () => {
        closeActionSheet();
        handleChangeRole(member.userId, "ADMIN");
      });
    }

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "sheet-option-btn danger";
    removeBtn.textContent = "Remove from group";
    removeBtn.addEventListener("click", () => {
      closeActionSheet();
      openRemoveConfirm(member.userId, member.username);
    });

    sheetOptionsEl.appendChild(roleBtn);
    sheetOptionsEl.appendChild(removeBtn);
  } else {
    const infoBtn = document.createElement("button");
    infoBtn.type = "button";
    infoBtn.className = "sheet-option-btn";
    infoBtn.textContent = "Only group admins can manage members";
    infoBtn.disabled = true;
    sheetOptionsEl.appendChild(infoBtn);
  }

  actionSheetBackdrop.classList.remove("hidden");
}

function closeActionSheet() {
  actionSheetBackdrop.classList.add("hidden");
}

async function handleChangeRole(targetUserId, newRole) {
  clearAlert();
  try {
    const res = await apiFetch(`${API_BASE}/groups/${groupId}/members/${targetUserId}/role`, {
      method: "PATCH",
      body: JSON.stringify({ role: newRole }),
    });

    if (!res.ok) {
      const msg = await parseErrorMessage(res, "Failed to update role.");
      showAlert("error", msg);
      return;
    }

    showAlert("success", "Member role updated.");
    await loadMembers();
  } catch (err) {
    if (err.message === "Unauthorized" || err.message === "Session expired") return;
    showAlert("error", "Network error while updating member role.");
  }
}

function openRemoveConfirm(targetUserId, username) {
  pendingRemoveTarget = { userId: targetUserId, username: username || "this member" };
  if (removeMemberConfirmText) {
    removeMemberConfirmText.textContent = `Remove ${pendingRemoveTarget.username} from ${currentGroupName || "this group"}?`;
  }
  removeMemberConfirmBox?.classList.remove("hidden");
}

function hideRemoveConfirm() {
  pendingRemoveTarget = null;
  removeMemberConfirmBox?.classList.add("hidden");
}

cancelRemoveMemberBtn?.addEventListener("click", hideRemoveConfirm);

confirmRemoveMemberBtn?.addEventListener("click", async () => {
  if (!pendingRemoveTarget) return;
  const { userId: targetUserId, username } = pendingRemoveTarget;
  hideRemoveConfirm();
  clearAlert();

  try {
    const res = await apiFetch(`${API_BASE}/groups/${groupId}/members/${targetUserId}`, {
      method: "DELETE",
    });

    if (!res.ok) {
      const msg = await parseErrorMessage(res, "Failed to remove member.");
      showAlert("error", msg);
      return;
    }

    showAlert("success", `${username} removed from group.`);
    await loadMembers();
  } catch (err) {
    if (err.message === "Unauthorized" || err.message === "Session expired") return;
    showAlert("error", "Network error while removing member.");
  }
});

// 3. Edit Group Name (Admin only)
if (editNameBtn) {
  editNameBtn.addEventListener("click", () => {
    groupNameInput.value = currentGroupName;
    groupNameDisplayRow.classList.add("hidden");
    editNameBox.classList.remove("hidden");
    groupNameInput.focus();
  });
}

if (cancelNameBtn) {
  cancelNameBtn.addEventListener("click", () => {
    editNameBox.classList.add("hidden");
    groupNameDisplayRow.classList.remove("hidden");
  });
}

if (saveNameBtn) {
  saveNameBtn.addEventListener("click", async () => {
    clearAlert();
    const updatedName = groupNameInput.value.trim();
    if (!updatedName) {
      showAlert("error", "Group name cannot be empty.");
      return;
    }

    saveNameBtn.disabled = true;
    try {
      const res = await apiFetch(`${API_BASE}/groups/${groupId}`, {
        method: "PATCH",
        body: JSON.stringify({ groupName: updatedName }),
      });

      if (!res.ok) {
        const msg = await parseErrorMessage(res, "Failed to update group name.");
        showAlert("error", msg);
        return;
      }

      const data = await res.json();
      currentGroupName = data.groupName || updatedName;
      updateGroupHeaderUI();
      editNameBox.classList.add("hidden");
      groupNameDisplayRow.classList.remove("hidden");
      showAlert("success", "Group name updated.");
    } catch (err) {
      if (err.message === "Unauthorized" || err.message === "Session expired") return;
      showAlert("error", "Network error while updating group name.");
    } finally {
      saveNameBtn.disabled = false;
    }
  });
}

// 4. Add Members Drawer + Search (Admin only)
if (toggleAddBtn) {
  toggleAddBtn.addEventListener("click", () => {
    addMembersDrawer.classList.toggle("hidden");
    if (!addMembersDrawer.classList.contains("hidden") && memberSearchInput) {
      memberSearchInput.focus();
    }
  });
}

if (memberSearchInput) {
  memberSearchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    const q = memberSearchInput.value.trim();
    if (!q) {
      searchResults = [];
      renderSearchResults();
      return;
    }
    searchTimer = setTimeout(() => searchCandidateUsers(q), 350);
  });
}

async function searchCandidateUsers(keyword) {
  try {
    const res = await apiFetch(`${SEARCH_API_URL}?keyword=${encodeURIComponent(keyword)}`);
    if (!res.ok) {
      memberSearchResults.innerHTML = `<p class="hint-text">Unable to search users.</p>`;
      return;
    }
    const data = await res.json();
    searchResults = Array.isArray(data) ? data : [];
    renderSearchResults();
  } catch (err) {
    if (err.message === "Unauthorized" || err.message === "Session expired") return;
    memberSearchResults.innerHTML = `<p class="hint-text">Search error.</p>`;
  }
}

function updateSelectedCountLabel() {
  if (confirmAddMembersBtn) {
    confirmAddMembersBtn.textContent = `Add Selected (${selectedUserIds.size})`;
  }
}

function renderSearchResults() {
  if (!memberSearchResults) return;
  memberSearchResults.innerHTML = "";

  if (!searchResults.length) {
    memberSearchResults.innerHTML = `<p class="hint-text">No users found.</p>`;
    return;
  }

  const existingIds = new Set(membersCache.map((m) => Number(m.userId)));

  searchResults.forEach((user) => {
    const uid = Number(user.userId);
    const alreadyInGroup = existingIds.has(uid);
    const isChecked = selectedUserIds.has(uid);

    const row = document.createElement("div");
    row.className = "search-result-item";

    const info = document.createElement("div");
    info.innerHTML = `<strong>${escapeHtml(user.username)}</strong>`;

    const actionEl = document.createElement("button");
    actionEl.type = "button";
    actionEl.className = "small-btn primary";

    if (alreadyInGroup) {
      actionEl.textContent = "In group";
      actionEl.disabled = true;
    } else {
      actionEl.textContent = isChecked ? "Selected ✓" : "Select";
      actionEl.addEventListener("click", () => {
        if (selectedUserIds.has(uid)) {
          selectedUserIds.delete(uid);
        } else {
          selectedUserIds.add(uid);
        }
        updateSelectedCountLabel();
        renderSearchResults();
      });
    }

    row.appendChild(info);
    row.appendChild(actionEl);
    memberSearchResults.appendChild(row);
  });
}

if (confirmAddMembersBtn) {
  confirmAddMembersBtn.addEventListener("click", async () => {
    clearAlert();
    if (selectedUserIds.size === 0) {
      showAlert("error", "Select at least one user to add.");
      return;
    }

    confirmAddMembersBtn.disabled = true;
    try {
      const res = await apiFetch(`${API_BASE}/groups/${groupId}/members`, {
        method: "POST",
        body: JSON.stringify({ memberIds: Array.from(selectedUserIds) }),
      });

      if (!res.ok) {
        const msg = await parseErrorMessage(res, "Failed to add members.");
        showAlert("error", msg);
        return;
      }

      selectedUserIds.clear();
      updateSelectedCountLabel();
      memberSearchInput.value = "";
      searchResults = [];
      renderSearchResults();
      addMembersDrawer.classList.add("hidden");
      showAlert("success", "Members added to group.");
      await loadMembers();
    } catch (err) {
      if (err.message === "Unauthorized" || err.message === "Session expired") return;
      showAlert("error", "Network error while adding members.");
    } finally {
      confirmAddMembersBtn.disabled = false;
    }
  });
}

// 5. Exit Group
function openExitConfirm() {
  if (exitGroupConfirmText) {
    exitGroupConfirmText.textContent = `Exit "${currentGroupName || "this group"}"?`;
  }
  exitGroupConfirmBox?.classList.remove("hidden");
}

function hideExitConfirm() {
  exitGroupConfirmBox?.classList.add("hidden");
}

exitGroupBtn?.addEventListener("click", () => {
  clearAlert();
  openExitConfirm();
});

cancelExitGroupBtn?.addEventListener("click", hideExitConfirm);

confirmExitGroupBtn?.addEventListener("click", async () => {
  hideExitConfirm();
  clearAlert();
  exitGroupBtn.disabled = true;

  try {
    const res = await apiFetch(`${API_BASE}/groups/${groupId}/leave`, {
      method: "DELETE",
    });

    if (!res.ok) {
      const msg = await parseErrorMessage(res, "Unable to leave group.");
      showAlert("error", msg);
      exitGroupBtn.disabled = false;
      return;
    }

    sessionStorage.removeItem("PaisaCircle_group_role_" + groupId);
    sessionStorage.removeItem("PaisaCircle_group_name_" + groupId);
    showAlert("success", "You left the group. Redirecting...");

    setTimeout(() => {
      window.location.replace("dashboard.html");
    }, 600);
  } catch (err) {
    if (err.message === "Unauthorized" || err.message === "Session expired") return;
    showAlert("error", "Network error while leaving group.");
    exitGroupBtn.disabled = false;
  }
});

if (closeSheetBtn) {
  closeSheetBtn.addEventListener("click", closeActionSheet);
}

if (actionSheetBackdrop) {
  actionSheetBackdrop.addEventListener("click", (e) => {
    if (e.target === actionSheetBackdrop) {
      closeActionSheet();
    }
  });
}

function escapeHtml(text) {
  if (text == null) return "";
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

if (!groupId) {
  window.location.replace("dashboard.html");
} else if (getToken()) {
  if (backBtn) {
    backBtn.setAttribute("href", `group-detail.html?groupId=${encodeURIComponent(groupId)}`);
  }
  if (adminTrackingLink) {
    adminTrackingLink.setAttribute("href", `admin-tracking.html?groupId=${encodeURIComponent(groupId)}`);
  }
  loadGroupInfo().then(loadMembers);
}