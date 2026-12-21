const SEARCH_API_URL = "http://localhost:8080/api/auth/search";
const CREATE_GROUP_API_URL = "http://localhost:8080/api/groups";

const groupNameInput = document.getElementById("groupName");
const contactSearch = document.getElementById("contactSearch");
const contactList = document.getElementById("contactList");
const selectedCount = document.getElementById("selectedCount");
const createGroupBtn = document.getElementById("createGroupBtn");

const TOKEN_KEY = "festify_jwt_token";
const USER_KEY = "festify_user_data";

let searchTimer;
let searchResults = [];
let selectedUsers = [];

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
    try {
        const token = localStorage.getItem(TOKEN_KEY);

        const response = await fetch(
            SEARCH_API_URL + "?keyword=" + encodeURIComponent(searchText),
            {
                method: "GET",
                headers: {
                    "Authorization": "Bearer " + token
                }
            }
        );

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

// Display contacts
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

        const userIdText = document.createElement("p");
        userIdText.textContent = "ID: " + user.userId;

        const mobile = document.createElement("p");
        mobile.textContent = "Mobile: " + user.mobile;

        details.appendChild(name);
        details.appendChild(userIdText);
        details.appendChild(mobile);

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

// Create Group
createGroupBtn.addEventListener("click", async function () {
    const groupName = groupNameInput.value.trim();

    if (groupName === "") {
        alert("Please enter group name.");
        return;
    }

    const token = localStorage.getItem(TOKEN_KEY);

    if (!token) {
        alert("Please login first.");
        window.location.href = "login.html";
        return;
    }

    const memberIds = selectedUsers.map(function (user) {
        return user.userId;
    });

    createGroupBtn.disabled = true;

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

        const responseText = await response.text();

        if (!response.ok) {
            throw new Error(responseText || "Group creation failed.");
        }

        alert("Group created successfully!");
        window.location.href = "dashboard.html";
    } catch (error) {
        alert(error.message);
    } finally {
        createGroupBtn.disabled = false;
    }
});