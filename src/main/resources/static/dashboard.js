const MY_GROUPS_API_URL = "http://localhost:8080/api/groups/my-groups";
const GROUPS_API_BASE = "http://localhost:8080/api/groups";

const TOKEN_KEY = "festify_jwt_token";
const USER_KEY = "festify_user_data";
const GUEST_KEY = "festify_guest_mode";

const groupList = document.getElementById("groupList");
const searchInput = document.getElementById("searchInput");
const userStatus = document.getElementById("userStatus");
const authLink = document.getElementById("authLink");

let allGroups = [];
let selectedLongPressGroup = null;
let longPressBar = null;

const token = localStorage.getItem(TOKEN_KEY);
const userData = JSON.parse(localStorage.getItem(USER_KEY) || "null");

document.addEventListener("DOMContentLoaded", function () {
    createLongPressBar();
    if (token) {
        userStatus.textContent = (userData && userData.username) ? userData.username : "Account";
        authLink.textContent = "Sign Out";
        loadGroups();
    } else {
        userStatus.textContent = "Guest Mode";
        authLink.textContent = "Sign In / Sync";
        showEmptyState(
            "No groups yet",
            "Sign in to view and manage your groups."
        );
    }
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

    const delBtn = document.createElement("button");
    delBtn.type = "button";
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
        const target = selectedLongPressGroup;
        hideLongPressBar();
        handleDashboardDelete(target.id, target.name, target.isLeft);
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
    document.querySelectorAll(".group-card.long-pressed").forEach((el) => {
        el.classList.remove("long-pressed");
        el.style.outline = "";
    });
    if (longPressBar) longPressBar.style.display = "none";
}

async function loadGroups() {
    try {
        const response = await fetch(MY_GROUPS_API_URL, {
            method: "GET",
            cache: "no-store",
            headers: {
                "Authorization": "Bearer " + token
            }
        });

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
    sessionStorage.removeItem("festify_group_role_" + groupId);
    sessionStorage.removeItem("festify_group_name_" + groupId);
    sessionStorage.removeItem("festify_funds_cache_" + groupId);
    sessionStorage.removeItem("festify_expenses_cache_" + groupId);
    sessionStorage.removeItem("festify_edit_fund_" + groupId);
    sessionStorage.removeItem("festify_edit_expense_" + groupId);
}

async function handleDashboardDelete(groupId, groupName, isLeft) {
    const confirmMsg = isLeft
        ? `Remove "${groupName}" from your account?`
        : `Delete "${groupName}" from your dashboard? New messages will bring it back.`;

    if (!confirm(confirmMsg)) return;

    try {
        const response = await fetch(`${GROUPS_API_BASE}/${encodeURIComponent(groupId)}/dashboard-delete`, {
            method: "DELETE",
            cache: "no-store",
            headers: {
                "Authorization": "Bearer " + token
            }
        });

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
        alert(message);
    } catch (error) {
        console.error("Dashboard Delete Error:", error);
        alert(error.message || "Network error.");
    }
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
        sessionStorage.setItem("festify_group_role_" + item.id, item.role);
        sessionStorage.setItem("festify_group_name_" + item.id, item.name);
    });
}

function displayGroups(groups) {
    groupList.innerHTML = "";
    hideLongPressBar();

    if (!Array.isArray(groups) || groups.length === 0) {
        showEmptyState(
            "No groups yet",
            "Tap + to create your first event group and track contributions."
        );
        return;
    }

    groups.forEach(function (group) {
        const id = group.groupId ?? group.id;
        if (!id) return;

        const role = String(group.role || group.currentUserRole || group.memberRole || "MEMBER").toUpperCase();
        const isLeft = role === "LEFT";
        const groupName = group.groupName || group.name || "Untitled Group";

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

        const sub = document.createElement("div");
        sub.className = "group-sub";
        sub.textContent = isLeft ? "Left group (Read-only)" : "Role: " + role;

        info.appendChild(name);
        info.appendChild(sub);

        groupCard.appendChild(avatar);
        groupCard.appendChild(info);

        attachLongPress(groupCard, { id, name: groupName, role, isLeft });
        groupList.appendChild(groupCard);
    });
}

function showEmptyState(title, message) {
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

searchInput.addEventListener("input", function () {
    const searchText = searchInput.value.trim().toLowerCase();

    const filteredGroups = allGroups.filter(function (group) {
        const gName = group.groupName || group.name || "";
        return gName.toLowerCase().includes(searchText);
    });

    displayGroups(filteredGroups);
});

authLink.addEventListener("click", function (event) {
    if (token) {
        event.preventDefault();
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        localStorage.removeItem(GUEST_KEY);
        window.location.href = "login.html";
    }
});