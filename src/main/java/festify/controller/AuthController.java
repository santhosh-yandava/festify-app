
package festify.controller;

import festify.dto.AuthResponse;
import festify.dto.ForgotPasswordRequest;
import festify.dto.LoginRequest;
import festify.dto.MessageResponse;
import festify.dto.RegisterRequest;
import festify.dto.ResetPasswordRequest;
import festify.dto.UserResponse;
import festify.service.AuthService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    // Registration
    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(
            @RequestBody RegisterRequest request) {

        AuthResponse response = authService.register(request);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // Login
    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(
            @RequestBody LoginRequest request) {

        AuthResponse response = authService.login(request);

        return ResponseEntity.ok(response);
    }

    // Send Registration OTP
    @PostMapping("/send-register-otp")
    public ResponseEntity<MessageResponse> sendRegisterOtp(
            @RequestBody Map<String, String> body) {

        String email = body.get("email");

        MessageResponse response = authService.sendRegistrationOtp(email);

        return ResponseEntity.ok(response);
    }

    // Verify Registration OTP
    @PostMapping("/verify-register-otp")
    public ResponseEntity<MessageResponse> verifyRegistrationOtp(
            @RequestBody Map<String, String> body) {

        String email = body.get("email");
        String otp = body.get("otp");

        MessageResponse response =
                authService.verifyRegistrationOtp(email, otp);

        return ResponseEntity.ok(response);
    }

    // Forgot Password
    @PostMapping("/forgot-password")
    public ResponseEntity<MessageResponse> forgotPassword(
            @RequestBody ForgotPasswordRequest request) {

        MessageResponse response = authService.forgotPassword(request);

        return ResponseEntity.ok(response);
    }

    // Reset Password
    @PostMapping("/reset-password")
    public ResponseEntity<MessageResponse> resetPassword(
            @RequestBody ResetPasswordRequest request) {

        MessageResponse response = authService.resetPassword(request);

        return ResponseEntity.ok(response);
    }
    @GetMapping("/search")
    public ResponseEntity<List<UserResponse>> searchUsers(
            @RequestParam(name = "keyword", defaultValue = "") String keyword) {
        return ResponseEntity.ok(authService.searchUsers(keyword));
    }
 // Profile details get cheyataniki
    @GetMapping("/me")
    public ResponseEntity<UserResponse> getMyProfile(
            org.springframework.security.core.Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        return ResponseEntity.ok(authService.getProfile(authentication.getName()));
    }

    // Instagram-style Username (ID) update cheyataniki
    @PatchMapping("/me/username")
    public ResponseEntity<UserResponse> updateMyUsername(
            @RequestBody Map<String, String> body,
            org.springframework.security.core.Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        String newUsername = body != null ? body.get("username") : null;
        return ResponseEntity.ok(authService.updateUsername(authentication.getName(), newUsername));
    }
}
