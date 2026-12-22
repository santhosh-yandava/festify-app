
const FORGOT_PASSWORD_API_URL = "http://localhost:8080/api/auth/forgot-password";

const forgotForm = document.getElementById("forgotForm");
const sendOtpBtn = document.getElementById("sendOtpBtn");
const forgotAlert = document.getElementById("forgotAlert");

function showAlert(type, message) {
    forgotAlert.textContent = message;
    forgotAlert.className = `alert ${type}`;
}

function clearAlert() {
    forgotAlert.textContent = "";
    forgotAlert.className = "alert hidden";
}

forgotForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    clearAlert();

    const email = document.getElementById("email").value.trim();

    sendOtpBtn.disabled = true;
    sendOtpBtn.textContent = "Sending OTP...";

    try {
        const response = await fetch(FORGOT_PASSWORD_API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email: email })
        });

        const data = await response.json().catch(function() {
            return {};
        });

        if (!response.ok) {
            throw new Error(data.message || "Failed to send OTP.");
        }

        sessionStorage.setItem("PaisaCircle_reset_email", email);

        showAlert("success", data.message || "OTP sent successfully.");

        setTimeout(function() {
            window.location.href = "otp.html";
        }, 1000);

    } catch (error) {
        showAlert("error", error.message);
    } finally {
        sendOtpBtn.disabled = false;
        sendOtpBtn.textContent = "Send Reset Link / OTP";
    }
});
