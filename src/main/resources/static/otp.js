const RESET_PASSWORD_API_URL = "/api/auth/reset-password";

const otpResetForm = document.getElementById("otpResetForm");
const resetBtn = document.getElementById("resetBtn");
const otpAlert = document.getElementById("otpAlert");
const targetEmailNote = document.getElementById("targetEmailNote");

const params = new URLSearchParams(window.location.search);

const rawEmail = params.get("email") ||
                 sessionStorage.getItem("PaisaCircle_reset_email");
const email = rawEmail ? rawEmail.trim().toLowerCase() : "";

if (email && targetEmailNote) {
    targetEmailNote.textContent = `Sent to: ${email}`;
    targetEmailNote.classList.remove("hidden");
}

function showAlert(type, message) {
    otpAlert.textContent = message;
    otpAlert.className = `alert ${type}`;
}

function clearAlert() {
    otpAlert.textContent = "";
    otpAlert.className = "alert hidden";
}

otpResetForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    clearAlert();

    const otp = document.getElementById("otp").value.trim();
    const newPassword = document.getElementById("newPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (!email) {
        showAlert("error", "Email not found. Please try again.");
        return;
    }

    if (newPassword !== confirmPassword) {
        showAlert("error", "New password and confirm password do not match.");
        return;
    }

    resetBtn.disabled = true;
    resetBtn.textContent = "Resetting...";

    let shouldRedirect = false;

    try {
        const response = await fetch(RESET_PASSWORD_API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email: email,
                otp: otp,
                newPassword: newPassword
            })
        });

        const data = await response.json().catch(function() {
            return {};
        });

        if (!response.ok) {
            throw new Error(data.message || "Invalid or expired OTP.");
        }

        sessionStorage.removeItem("PaisaCircle_reset_email");
        shouldRedirect = true;

        showAlert("success", data.message || "Password reset successful!");

        setTimeout(function() {
            window.location.href = "login.html";
        }, 900);

    } catch (error) {
        showAlert("error", error.message);

    } finally {
        if (!shouldRedirect) {
            resetBtn.disabled = false;
            resetBtn.textContent = "Reset Password";
        }
    }
});

const toggleButtons = document.querySelectorAll(".toggle-password");

toggleButtons.forEach(function(button) {
    button.addEventListener("click", function() {
        const targetId = button.getAttribute("data-target");
        const passwordInput = document.getElementById(targetId);
        if (!passwordInput) return;

        if (passwordInput.type === "password") {
            passwordInput.type = "text";
            button.textContent = "🙈";
        } else {
            passwordInput.type = "password";
            button.textContent = "👁️";
        }
    });
});