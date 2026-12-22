const SEARCH_API_URL = "/api/auth/search";
const CREATE_GROUP_API_URL = "/api/groups";

const groupNameInput = document.getElementById("groupName");
const contactSearch = document.getElementById("contactSearch");
const contactList = document.getElementById("contactList");
const selectedCount = document.getElementById("selectedCount");
const createGroupBtn = document.getElementById("createGroupBtn");
const groupAlert = document.getElementById("groupAlert");

const TOKEN_KEY = "PaisaCircle_jwt_token";
const USER_KEY = "PaisaCircle_user_data";

let searchTimer;
let searchResults = [];
let selectedUsers = [];

function showAlert(type, message) {
    if (!groupAlert) return;
    groupAlert.textContent = message;
    groupAlert.className = `alert ${type}`;
    groupAlert.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function clearAlert() {
    if (!groupAlert) return;
    groupAlert.textContent = "";
    groupAlert.className = "alert hidden";
}

function clearAuthAndRedirect() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem("token");
    localStorage.removeItem("jwtToken");
    window.location.replace("login.html");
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

// Page load auth check
requireToken();

// Search contacts using username or mobile number
contactSearch.addEventListener("input", function () {
    clearTimeout(searchTimer);

    const searchText = contactSearch.value.trim();

    if (searchText.length === 0) {
        searchResults = [];
        displayContacts();
        return;
    }

    searchTimer = setTimeout(function () {
        searchUsers(searchText);
    }, 400);
});

// Search users API
async function searchUsers(searchText) {
    const token = requireToken();
    if (!token) return;

    try {
        const response = await fetch(
            SEARCH_API_URL + "?keyword=" + encodeURIComponent(searchText),
            {
                method: "GET",
                headers: {
                    "Authorization": "Bearer " + token
                }
            }
        );

        if (response.status === 401) {
            clearAuthAndRedirect();
            return;
        }

        if (!response.ok) {
            throw new Error("Unable to search users.");
        }

        const data = await response.json();
        const currentUser = JSON.parse(localStorage.getItem(USER_KEY) || "null");
        const currentUserId = currentUser ? currentUser.userId : null;

        searchResults = Array.isArray(data)
            ? data.filter(function (user) {
                return user.userId !== currentUserId;
            })
            : [];

        displayContacts();
    } catch (error) {
        contactList.innerHTML = "<p>Unable to search contacts.</p>";
        console.error(error);
    }
}

// Display contacts (username only, no ID or mobile)
function displayContacts() {
    contactList.innerHTML = "";

    if (searchResults.length === 0) {
        contactList.innerHTML = "<p>No users found.</p>";
        return;
    }

    searchResults.forEach(function (user) {
        const isSelected = selectedUsers.some(function (selectedUser) {
            return selectedUser.userId === user.userId;
        });

        const contactItem = document.createElement("div");
        contactItem.className = "contact-item";

        const contactInfo = document.createElement("div");
        contactInfo.className = "contact-info";

        const avatar = document.createElement("div");
        avatar.className = "contact-avatar";
        avatar.textContent = (user.username || "U").charAt(0).toUpperCase();

        const details = document.createElement("div");
        details.className = "contact-details";

        const name = document.createElement("h4");
        name.textContent = user.username;

        details.appendChild(name);

        contactInfo.appendChild(avatar);
        contactInfo.appendChild(details);

        const addButton = document.createElement("button");
        addButton.type = "button";
        addButton.className = "add-contact-btn";
        addButton.textContent = isSelected ? "✓" : "+";

        if (isSelected) {
            addButton.classList.add("selected");
        }

        addButton.addEventListener("click", function () {
            toggleUser(user);
        });

        contactItem.appendChild(contactInfo);
        contactItem.appendChild(addButton);

        contactList.appendChild(contactItem);
    });
}

// Add or remove selected user
function toggleUser(user) {
    const existingIndex = selectedUsers.findIndex(function (selectedUser) {
        return selectedUser.userId === user.userId;
    });

    if (existingIndex === -1) {
        selectedUsers.push(user);
    } else {
        selectedUsers.splice(existingIndex, 1);
    }

    selectedCount.textContent = selectedUsers.length + " selected";
    displayContacts();
}

// Create Group (with inline banner instead of browser alert)
createGroupBtn.addEventListener("click", async function () {
    clearAlert();

    const groupName = groupNameInput.value.trim();

    if (groupName === "") {
        showAlert("error", "Please enter group name.");
        groupNameInput.focus();
        return;
    }

    const token = requireToken();
    if (!token) return;

    const memberIds = selectedUsers.map(function (user) {
        return user.userId;
    });

    createGroupBtn.disabled = true;
    createGroupBtn.textContent = "Creating...";

    try {
        const response = await fetch(CREATE_GROUP_API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + token
            },
            body: JSON.stringify({
                groupName: groupName,
                memberIds: memberIds
            })
        });

        if (response.status === 401) {
            clearAuthAndRedirect();
            return;
        }

        const responseText = await response.text();

        if (!response.ok) {
            let msg = "Group creation failed.";
            try {
                const errJson = JSON.parse(responseText);
                if (errJson.message) msg = errJson.message;
            } catch {
                if (responseText) msg = responseText;
            }
            throw new Error(msg);
        }

        showAlert("success", "Group created successfully! Redirecting...");

        setTimeout(function () {
            window.location.replace("dashboard.html");
        }, 700);
    } catch (error) {
        showAlert("error", error.message);
        createGroupBtn.disabled = false;
        createGroupBtn.textContent = "Create Group";
    }
});