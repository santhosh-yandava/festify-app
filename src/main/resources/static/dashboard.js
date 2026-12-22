const MY_GROUPS_API_URL = "/api/groups/my-groups";
const GROUPS_API_BASE = "/api/groups";
const PROFILE_API_URL = "/api/auth/me";
const USERNAME_API_URL = "/api/auth/me/username";

const TOKEN_KEY = "PaisaCircle_jwt_token";
const USER_KEY = "PaisaCircle_user_data";

const groupList = document.getElementById("groupList");
const searchInput = document.getElementById("searchInput");
const userStatus = document.getElementById("userStatus");
const authLink = document.getElementById("authLink");

const profileMenuLink = document.getElementById("profileMenuLink");
const profileModalBackdrop = document.getElementById("profileModalBackdrop");
const closeProfileModalBtn = document.getElementById("closeProfileModalBtn");
const profileAvatar = document.getElementById("profileAvatar");
const profileHandlePreview = document.getElementById("profileHandlePreview");
const profileUsernameInput = document.getElementById("profileUsernameInput");
const profileEmailValue = document.getElementById("profileEmailValue");
const profileMobileValue = document.getElementById("profileMobileValue");
const profileMsg = document.getElementById("profileMsg");
const saveProfileUsernameBtn = document.getElementById("saveProfileUsernameBtn");

let allGroups = [];
let selectedLongPressGroup = null;
let pendingDeleteGroup = null;
let longPressBar = null;
let dashboardAlert = null;
let alertTimer = null;

function ensureDashboardAlert() {
    if (dashboardAlert || !groupList || !groupList.parentElement) return;
    dashboardAlert = document.createElement("div");
    dashboardAlert.id = "dashboardAlert";
    dashboardAlert.className = "alert hidden";
    dashboardAlert.setAttribute("role", "alert");
    groupList.parentElement.insertBefore(dashboardAlert, groupList);
}

function showDashboardAlert(type, message) {
    ensureDashboardAlert();
    dashboardAlert.textContent = message;
    dashboardAlert.className = `alert ${type}`;
    clearTimeout(alertTimer);
    alertTimer = setTimeout(() => {
        dashboardAlert.className = "alert hidden";
    }, 3500);
}

function clearAuthAndRedirect() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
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

function requireToken() {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token || isTokenExpired(token)) {
        clearAuthAndRedirect();
        return null;
    }
    return token;
}

document.addEventListener("DOMContentLoaded", function () {
    const token = requireToken();
    if (!token) return;

    ensureDashboardAlert();
    createLongPressBar();

    const userData = JSON.parse(localStorage.getItem(USER_KEY) || "null");
    if (userStatus) {
        userStatus.textContent = (userData && userData.username) ? userData.username : "Account";
    }
    if (authLink) {
        authLink.textContent = "Sign Out";
    }
    loadGroups();
});

function createLongPressBar() {
    if (longPressBar || !groupList || !groupList.parentElement) return;

    longPressBar = document.createElement("div");
    longPressBar.id = "groupLongPressBar";
    longPressBar.style.display = "none";
    longPressBar.style.alignItems = "center";
    longPressBar.style.justifyContent = "space-between";
    longPressBar.style.gap = "10px";
    longPressBar.style.padding = "10px 14px";
    longPressBar.style.marginTop = "10px";
    longPressBar.style.marginBottom = "10px";
    longPressBar.style.borderRadius = "12px";
    longPressBar.style.background = "#F3F0FF";
    longPressBar.style.border = "1px solid #3B286D";

    const label = document.createElement("span");
    label.id = "longPressLabel";
    label.style.fontWeight = "700";
    label.style.fontSize = "13px";
    label.style.color = "#322659";

    const actions = document.createElement("div");
    actions.style.display = "flex";
    actions.style.gap = "8px";
    actions.style.flexShrink = "0";

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.id = "longPressDeleteBtn";
    delBtn.textContent = "Delete";
    delBtn.style.padding = "6px 12px";
    delBtn.style.border = "none";
    delBtn.style.borderRadius = "8px";
    delBtn.style.background = "#DC2626";
    delBtn.style.color = "#FFFFFF";
    delBtn.style.fontWeight = "700";
    delBtn.style.cursor = "pointer";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = "Cancel";
    cancelBtn.style.padding = "6px 10px";
    cancelBtn.style.border = "1px solid #CBD5E1";
    cancelBtn.style.borderRadius = "8px";
    cancelBtn.style.background = "#FFFFFF";
    cancelBtn.style.color = "#322659";
    cancelBtn.style.fontWeight = "700";
    cancelBtn.style.cursor = "pointer";

    delBtn.addEventListener("click", function () {
        if (!selectedLongPressGroup) return;

        if (!pendingDeleteGroup || String(pendingDeleteGroup.id) !== String(selectedLongPressGroup.id)) {
            pendingDeleteGroup = { ...selectedLongPressGroup };
            const lbl = document.getElementById("longPressLabel");
            if (lbl) {
                lbl.textContent = pendingDeleteGroup.isLeft
                    ? `Confirm remove "${pendingDeleteGroup.name}"?`
                    : `Confirm hide "${pendingDeleteGroup.name}"?`;
            }
            delBtn.textContent = "Confirm";
            return;
        }

        const target = pendingDeleteGroup;
        hideLongPressBar();
        executeDashboardDelete(target.id, target.isLeft);
    });

    cancelBtn.addEventListener("click", hideLongPressBar);

    actions.appendChild(delBtn);
    actions.appendChild(cancelBtn);
    longPressBar.appendChild(label);
    longPressBar.appendChild(actions);

    groupList.parentElement.insertBefore(longPressBar, groupList);
}

function showLongPressBar(item, cardEl) {
    document.querySelectorAll(".group-card.long-pressed").forEach((el) => {
        el.classList.remove("long-pressed");
        el.style.outline = "";
    });
    selectedLongPressGroup = item;
    pendingDeleteGroup = null;
    const delBtn = document.getElementById("longPressDeleteBtn");
    if (delBtn) delBtn.textContent = "Delete";

    if (cardEl) {
        cardEl.classList.add("long-pressed");
        cardEl.style.outline = "2px solid #3B286D";
    }
    const label = document.getElementById("longPressLabel");
    if (label) {
        label.textContent = item.isLeft
            ? `${item.name} (Left — remove membership)`
            : `${item.name} (Delete from list until new SMS)`;
    }
    if (longPressBar) longPressBar.style.display = "flex";
}

function hideLongPressBar() {
    selectedLongPressGroup = null;
    pendingDeleteGroup = null;
    const delBtn = document.getElementById("longPressDeleteBtn");
    if (delBtn) delBtn.textContent = "Delete";
    document.querySelectorAll(".group-card.long-pressed").forEach((el) => {
        el.classList.remove("long-pressed");
        el.style.outline = "";
    });
    if (longPressBar) longPressBar.style.display = "none";
}

async function loadGroups() {
    const token = requireToken();
    if (!token) return;

    try {
        const response = await fetch(MY_GROUPS_API_URL, {
            method: "GET",
            cache: "no-store",
            headers: {
                "Authorization": "Bearer " + token
            }
        });

        if (response.status === 401) {
            clearAuthAndRedirect();
            return;
        }

        const responseText = await response.text();
        if (!response.ok) {
            throw new Error(responseText || "Unable to load groups.");
        }

        allGroups = JSON.parse(responseText);
        displayGroups(allGroups);
    } catch (error) {
        console.error("Load Groups Error:", error);
        showEmptyState("Something went wrong", error.message);
    }
}

function clearGroupSessionCache(groupId) {
    sessionStorage.removeItem("PaisaCircle_group_role_" + groupId);
    sessionStorage.removeItem("PaisaCircle_group_name_" + groupId);
    sessionStorage.removeItem("PaisaCircle_funds_cache_" + groupId);
    sessionStorage.removeItem("PaisaCircle_expenses_cache_" + groupId);
    sessionStorage.removeItem("PaisaCircle_edit_fund_" + groupId);
    sessionStorage.removeItem("PaisaCircle_edit_expense_" + groupId);
}

async function executeDashboardDelete(groupId, isLeft) {
    const token = requireToken();
    if (!token) return;

    try {
        const response = await fetch(`${GROUPS_API_BASE}/${encodeURIComponent(groupId)}/dashboard-delete`, {
            method: "DELETE",
            cache: "no-store",
            headers: {
                "Authorization": "Bearer " + token
            }
        });

        if (response.status === 401) {
            clearAuthAndRedirect();
            return;
        }

        const raw = await response.text();
        if (!response.ok) {
            throw new Error(raw || "Failed to delete group.");
        }

        clearGroupSessionCache(groupId);

        allGroups = allGroups.filter(function (g) {
            const gId = g.groupId ?? g.id;
            return String(gId) !== String(groupId);
        });
        displayGroups(allGroups);

        let message = isLeft
            ? "Group removed from your account."
            : "Group removed from dashboard. New messages will bring it back.";
        try {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.message) message = parsed.message;
        } catch {}
        showDashboardAlert("success", message);
    } catch (error) {
        console.error("Dashboard Delete Error:", error);
        showDashboardAlert("error", error.message || "Network error.");
    }
}

function hasUnreadSms(group, id) {
    if (group.hasUnreadMessages === true || group.unread === true) return true;

    const rawCount = Number(
        group.unreadCount ??
        group.unreadMessagesCount ??
        group.unreadSmsCount ??
        0
    );
    if (!Number.isNaN(rawCount) && rawCount > 0) return true;

    const lastMsgId = Number(group.lastMessageId ?? group.latestMessageId ?? 0);
    const seenMsgId = Number(localStorage.getItem("PaisaCircle_seen_msg_" + id) || 0);
    return lastMsgId > 0 && lastMsgId > seenMsgId;
}

function getGroupSortScore(group) {
    const timeRaw =
        group.lastMessageAt ||
        group.latestMessageAt ||
        group.lastActivityAt ||
        group.updatedAt ||
        group.createdAt;
    const timeMs = timeRaw ? Date.parse(String(timeRaw).replace(" ", "T")) : 0;
    const msgId = Number(group.lastMessageId ?? group.latestMessageId ?? 0);
    return {
        timeMs: Number.isNaN(timeMs) ? 0 : timeMs,
        msgId: Number.isNaN(msgId) ? 0 : msgId,
    };
}

function sortGroupsByLatest(groups) {
    return [...groups].sort((a, b) => {
        const sa = getGroupSortScore(a);
        const sb = getGroupSortScore(b);
        if (sb.timeMs !== sa.timeMs) return sb.timeMs - sa.timeMs;
        if (sb.msgId !== sa.msgId) return sb.msgId - sa.msgId;
        return Number(b.groupId ?? b.id ?? 0) - Number(a.groupId ?? a.id ?? 0);
    });
}

function attachLongPress(cardEl, item) {
    let timer = null;
    let triggered = false;

    const startPress = () => {
        triggered = false;
        clearTimeout(timer);
        timer = setTimeout(() => {
            triggered = true;
            showLongPressBar(item, cardEl);
        }, 550);
    };

    const cancelPress = () => {
        clearTimeout(timer);
    };

    cardEl.addEventListener("pointerdown", startPress);
    cardEl.addEventListener("pointerup", cancelPress);
    cardEl.addEventListener("pointerleave", cancelPress);
    cardEl.addEventListener("pointercancel", cancelPress);

    cardEl.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        showLongPressBar(item, cardEl);
    });

    cardEl.addEventListener("click", (e) => {
        if (triggered || selectedLongPressGroup) {
            e.preventDefault();
            triggered = false;
            return;
        }
        sessionStorage.setItem("PaisaCircle_group_role_" + item.id, item.role);
        sessionStorage.setItem("PaisaCircle_group_name_" + item.id, item.name);
        if (item.lastMessageId > 0) {
            localStorage.setItem("PaisaCircle_seen_msg_" + item.id, String(item.lastMessageId));
        }
    });
}

function displayGroups(groups) {
    if (!groupList) return;
    groupList.innerHTML = "";
    hideLongPressBar();

    if (!Array.isArray(groups) || groups.length === 0) {
        showEmptyState(
            "No groups yet",
            "Tap + to create your first event group and track contributions."
        );
        return;
    }

    const orderedGroups = sortGroupsByLatest(groups);

    orderedGroups.forEach(function (group) {
        const id = group.groupId ?? group.id;
        if (!id) return;

        const role = String(group.role || group.currentUserRole || group.memberRole || "MEMBER").toUpperCase();
        const isLeft = role === "LEFT";
        const groupName = group.groupName || group.name || "Untitled Group";
        const unread = !isLeft && hasUnreadSms(group, id);
        const lastMessageId = Number(group.lastMessageId ?? group.latestMessageId ?? 0);

        const groupCard = document.createElement("a");
        groupCard.className = "group-card";
        groupCard.href = "group-detail.html?groupId=" + encodeURIComponent(id);

        const avatar = document.createElement("div");
        avatar.className = "group-avatar";
        avatar.textContent = groupName.charAt(0).toUpperCase();

        const info = document.createElement("div");
        info.className = "group-info";

        const name = document.createElement("div");
        name.className = "group-name";
        name.textContent = groupName;

        info.appendChild(name);

        if (isLeft) {
            const sub = document.createElement("div");
            sub.className = "group-sub";
            sub.textContent = "Left group (Read-only)";
            info.appendChild(sub);
        }

        groupCard.appendChild(avatar);
        groupCard.appendChild(info);

        if (unread) {
            const dot = document.createElement("span");
            dot.className = "unread-dot";
            dot.title = "Unread messages";
            dot.style.marginLeft = "auto";
            groupCard.appendChild(dot);
        }

        attachLongPress(groupCard, { id, name: groupName, role, isLeft, lastMessageId });
        groupList.appendChild(groupCard);
    });
}

function showEmptyState(title, message) {
    if (!groupList) return;
    groupList.innerHTML = "";

    const emptyCard = document.createElement("div");
    emptyCard.className = "empty-card";

    const emptyTitle = document.createElement("div");
    emptyTitle.className = "empty-title";
    emptyTitle.textContent = title;

    const emptySub = document.createElement("p");
    emptySub.className = "empty-sub";
    emptySub.textContent = message;

    emptyCard.appendChild(emptyTitle);
    emptyCard.appendChild(emptySub);

    groupList.appendChild(emptyCard);
}

searchInput?.addEventListener("input", function () {
    const searchText = searchInput.value.trim().toLowerCase();

    const filteredGroups = allGroups.filter(function (group) {
        const gName = group.groupName || group.name || "";
        return gName.toLowerCase().includes(searchText);
    });

    displayGroups(filteredGroups);
});

authLink?.addEventListener("click", function (event) {
    event.preventDefault();
    clearAuthAndRedirect();
});

/* Profile Modal */
function showProfileMsg(type, text) {
    if (!profileMsg) return;
    profileMsg.textContent = text;
    profileMsg.className = `profile-msg ${type}`;
}

function fillProfileUI(user) {
    const uname = (user?.username || "user").trim();
    if (profileAvatar) profileAvatar.textContent = uname.charAt(0).toUpperCase();
    if (profileHandlePreview) profileHandlePreview.textContent = `@${uname}`;
    if (profileUsernameInput) profileUsernameInput.value = uname;
    if (profileEmailValue) profileEmailValue.textContent = user?.email || "-";
    if (profileMobileValue) profileMobileValue.textContent = user?.mobile || "-";
    if (userStatus) userStatus.textContent = uname;
}

async function openProfileModal() {
    const token = requireToken();
    if (!token) return;

    if (profileMsg) profileMsg.className = "profile-msg hidden";
    profileModalBackdrop?.classList.remove("hidden");

    const cached = JSON.parse(localStorage.getItem(USER_KEY) || "null");
    if (cached) fillProfileUI(cached);

    try {
        const res = await fetch(PROFILE_API_URL, {
            cache: "no-store",
            headers: { "Authorization": "Bearer " + token }
        });
        if (res.status === 401) {
            clearAuthAndRedirect();
            return;
        }
        if (res.ok) {
            const data = await res.json();
            localStorage.setItem(USER_KEY, JSON.stringify(data));
            fillProfileUI(data);
        }
    } catch {}
}

function closeProfileModal() {
    profileModalBackdrop?.classList.add("hidden");
}

profileMenuLink?.addEventListener("click", (e) => {
    e.preventDefault();
    profileMenuLink.closest("details")?.removeAttribute("open");
    openProfileModal();
});

userStatus?.addEventListener("click", openProfileModal);
closeProfileModalBtn?.addEventListener("click", closeProfileModal);

profileModalBackdrop?.addEventListener("click", (e) => {
    if (e.target === profileModalBackdrop) closeProfileModal();
});

profileUsernameInput?.addEventListener("input", () => {
    const cleaned = profileUsernameInput.value.toLowerCase().replace(/[^a-z0-9._]/g, "");
    if (profileUsernameInput.value !== cleaned) {
        profileUsernameInput.value = cleaned;
    }
    if (profileHandlePreview) {
        profileHandlePreview.textContent = cleaned ? `@${cleaned}` : "@username";
    }
});

saveProfileUsernameBtn?.addEventListener("click", async () => {
    const token = requireToken();
    if (!token) return;

    const newUsername = (profileUsernameInput?.value || "").trim().toLowerCase();
    if (!/^[a-z0-9._]{3,30}$/.test(newUsername)) {
        showProfileMsg("error", "Use 3-30 chars: lowercase letters, numbers, . or _");
        return;
    }

    if (saveProfileUsernameBtn) {
        saveProfileUsernameBtn.disabled = true;
        saveProfileUsernameBtn.textContent = "Saving...";
    }

    try {
        const res = await fetch(USERNAME_API_URL, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + token
            },
            body: JSON.stringify({ username: newUsername })
        });
        if (res.status === 401) {
            clearAuthAndRedirect();
            return;
        }

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            showProfileMsg("error", data.message || "Could not update username.");
            return;
        }

        localStorage.setItem(USER_KEY, JSON.stringify(data));
        fillProfileUI(data);
        showProfileMsg("success", "Username updated successfully!");
    } catch {
        showProfileMsg("error", "Network error while saving username.");
    } finally {
        if (saveProfileUsernameBtn) {
            saveProfileUsernameBtn.disabled = false;
            saveProfileUsernameBtn.textContent = "Save Username";
        }
    }
});