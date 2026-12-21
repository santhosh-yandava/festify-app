
const LOGIN_API_URL = "http://localhost:8080/api/auth/login";

const TOKEN_KEY = "festify_jwt_token";
const USER_KEY = "festify_user_data";
const GUEST_KEY = "festify_guest_mode";

const loginForm = document.getElementById("loginForm");
const loginBtn = document.getElementById("loginBtn");
const guestBtn = document.getElementById("guestBtn");
const loginAlert = document.getElementById("loginAlert");

function showAlert(type, message) {
    loginAlert.textContent = message;
    loginAlert.className = `alert ${type}`;
}

function clearAlert() {
    loginAlert.textContent = "";
    loginAlert.className = "alert hidden";
}

// Login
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
            window.location.href = "dashboard.html";
        }, 700);

    } catch (error) {

        showAlert("error", error.message);

    } finally {

        loginBtn.disabled = false;
        loginBtn.textContent = "Sign In";
    }
});

// Guest Login
guestBtn.addEventListener("click", function () {

    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);

    localStorage.setItem(GUEST_KEY, "true");
});
const togglePassword = document.getElementById("togglePassword");
const passwordInput = document.getElementById("pass");

togglePassword.addEventListener("click", function() {

    if (passwordInput.type === "password") {
        passwordInput.type = "text";
        togglePassword.textContent = "🙈";
    } else {
        passwordInput.type = "password";
        togglePassword.textContent = "👁️";
    }

});