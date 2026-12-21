
const REGISTER_API_URL = "http://localhost:8080/api/auth/register";

const SEND_REG_OTP_URL = "http://localhost:8080/api/auth/send-register-otp";

const VERIFY_OTP_URL = "http://localhost:8080/api/auth/verify-register-otp";

const registerForm = document.getElementById("registerForm");
const formAlert = document.getElementById("formAlert");

const usernameInput = document.getElementById("username");
const emailInput = document.getElementById("email");
const mobileInput = document.getElementById("mobile");

const verifyEmailBtn = document.getElementById("verifyEmailBtn");
const otpBox = document.getElementById("otpBox");
const emailOtpInput = document.getElementById("emailOtp");
const confirmOtpBtn = document.getElementById("confirmOtpBtn");

const remainingFields = document.getElementById("remainingFields");
const submitBtn = document.getElementById("submitBtn");

let isEmailVerified = false;

// Display alert message
function showAlert(type, message) {
    formAlert.textContent = message;
    formAlert.className = `alert ${type}`;
}

// Clear alert message
function clearAlert() {
    formAlert.textContent = "";
    formAlert.className = "alert hidden";
}

// Step 1: Send Registration OTP
verifyEmailBtn.addEventListener("click", async function () {

    clearAlert();

    const email = emailInput.value.trim().toLowerCase();

    if (!email || !emailInput.checkValidity()) {
        showAlert("error", "Please enter a valid email address.");
        return;
    }

    verifyEmailBtn.disabled = true;
    verifyEmailBtn.textContent = "Sending...";

    try {

        const response = await fetch(SEND_REG_OTP_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email: email
            })
        });

        const data = await response.json().catch(function () {
            return {};
        });

        if (!response.ok) {
            throw new Error(data.message || "Failed to send OTP.");
        }

        otpBox.classList.remove("hidden");

        verifyEmailBtn.textContent = "Resend";
        verifyEmailBtn.disabled = false;

        showAlert("success", "OTP sent to " + email);

    } catch (error) {

        verifyEmailBtn.textContent = "Verify";
        verifyEmailBtn.disabled = false;

        showAlert("error", error.message);
    }
});

// Step 2: Verify Registration OTP
confirmOtpBtn.addEventListener("click", async function () {

    clearAlert();

    const email = emailInput.value.trim().toLowerCase();
    const otp = emailOtpInput.value.trim();

    if (!/^\d{6}$/.test(otp)) {
        showAlert("error", "Please enter a valid 6-digit OTP.");
        return;
    }

    confirmOtpBtn.disabled = true;
    confirmOtpBtn.textContent = "Checking...";

    try {

        const response = await fetch(VERIFY_OTP_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email: email,
                otp: otp
            })
        });

        const data = await response.json().catch(function () {
            return {};
        });

        if (!response.ok) {
            throw new Error(data.message || "Invalid or expired OTP.");
        }

        isEmailVerified = true;

        emailInput.readOnly = true;

        verifyEmailBtn.textContent = "Verified ✓";
        verifyEmailBtn.disabled = true;

        otpBox.classList.add("hidden");
        remainingFields.classList.remove("hidden");

        showAlert("success", "Email verified successfully!");

    } catch (error) {

        confirmOtpBtn.disabled = false;
        confirmOtpBtn.textContent = "Confirm OTP";

        showAlert("error", error.message);
    }
});

// Step 3: Register User
registerForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    clearAlert();

    if (!isEmailVerified) {
        showAlert("error", "Please verify your email first.");
        return;
    }

    const username = usernameInput.value.trim();
    const email = emailInput.value.trim().toLowerCase();
    const mobile = mobileInput.value.trim();

    const password = document.getElementById("pass").value;
    const confirmPassword = document.getElementById("cpass").value;

    if (password !== confirmPassword) {
        showAlert("error", "Password and Confirm Password do not match.");
        return;
    }

    if (!/^\d{10}$/.test(mobile)) {
        showAlert("error", "Please enter a valid 10-digit mobile number.");
        return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Creating Account...";

    try {

        const response = await fetch(REGISTER_API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                username: username,
                email: email,
                mobile: mobile,
                password: password
            })
        });

        const data = await response.json().catch(function () {
            return {};
        });

        if (!response.ok) {
            throw new Error(data.message || "Registration failed.");
        }

        // Store JWT token
        if (data.token) {
            localStorage.setItem("festify_jwt_token", data.token);
        }

        // Store user information
        const userPayload = {
            userId: data.userId,
            username: data.username || username,
            email: data.email || email,
            mobile: data.mobile || mobile
        };

        localStorage.setItem(
            "festify_user_data",
            JSON.stringify(userPayload)
        );

        localStorage.removeItem("festify_guest_mode");

        showAlert("success", "Account created successfully!");

        setTimeout(function () {
            window.location.href = "dashboard.html";
        }, 600);

    } catch (error) {

        showAlert("error", error.message);

    } finally {

        submitBtn.disabled = false;
        submitBtn.textContent = "Sign Up";
    }
});
const toggleButtons = document.querySelectorAll(".toggle-password");

toggleButtons.forEach(function(button) {
    button.addEventListener("click", function() {
        const targetId = button.getAttribute("data-target");
        const passwordInput = document.getElementById(targetId);

        if (passwordInput.type === "password") {
            passwordInput.type = "text";
            button.textContent = "🙈";
        } else {
            passwordInput.type = "password";
            button.textContent = "👁️";
        }
    });
});
