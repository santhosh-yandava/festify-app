const LOGIN_API_URL = "/api/auth/login";

const TOKEN_KEY = "PaisaCircle_jwt_token";
const USER_KEY = "PaisaCircle_user_data";
const GUEST_KEY = "PaisaCircle_guest_mode";

const loginForm = document.getElementById("loginForm");
const loginBtn = document.getElementById("loginBtn");
const loginAlert = document.getElementById("loginAlert");

function showAlert(type, message) {
    loginAlert.textContent = message;
    loginAlert.className = `alert ${type}`;
}

function clearAlert() {
    loginAlert.textContent = "";
    loginAlert.className = "alert hidden";
}

function isJwtValid(token) {
    try {
        const parts = token.split(".");
        if (parts.length !== 3) return false;
        const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
        if (!payload.exp) return true;
        return Date.now() < payload.exp * 1000 - 10000;
    } catch {
        return false;
    }
}

// Already valid 30-day token unte login page skip chesi dashboard ki vellu
const existingToken = localStorage.getItem(TOKEN_KEY);
if (existingToken && isJwtValid(existingToken)) {
    window.location.replace("dashboard.html");
} else if (existingToken) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
}
localStorage.removeItem(GUEST_KEY);

loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    clearAlert();

    const identifier = document.getElementById("user").value.trim();
    const password = document.getElementById("pass").value;

    loginBtn.disabled = true;
    loginBtn.textContent = "Signing In...";

    try {
        const response = await fetch(LOGIN_API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                identifier: identifier,
                password: password
            })
        });

        const data = await response.json().catch(function () {
            return {};
        });

        if (!response.ok) {
            throw new Error(data.message || "Invalid login credentials.");
        }

        if (!data.token) {
            throw new Error("Login response does not contain a JWT token.");
        }

        localStorage.removeItem(GUEST_KEY);
        localStorage.setItem(TOKEN_KEY, data.token);

        const userPayload = {
            userId: data.userId,
            username: data.username,
            email: data.email,
            mobile: data.mobile
        };

        localStorage.setItem(USER_KEY, JSON.stringify(userPayload));

        showAlert("success", "Login successful! Redirecting...");

        setTimeout(function () {
            window.location.replace("dashboard.html");
        }, 700);
    } catch (error) {
        showAlert("error", error.message);
    } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = "Sign In";
    }
});

const togglePassword = document.getElementById("togglePassword");
const passwordInput = document.getElementById("pass");

togglePassword.addEventListener("click", function () {
    if (passwordInput.type === "password") {
        passwordInput.type = "text";
        togglePassword.textContent = "🙈";
    } else {
        passwordInput.type = "password";
        togglePassword.textContent = "👁️";
    }
});