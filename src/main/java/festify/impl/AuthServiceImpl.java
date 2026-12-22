
package festify.impl;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import festify.dto.AuthResponse;
import festify.dto.ForgotPasswordRequest;
import festify.dto.LoginRequest;
import festify.dto.RegisterRequest;
import festify.dto.ResetPasswordRequest;
import festify.dto.UserResponse;
import festify.dto.MessageResponse;

import festify.entity.User;
import festify.entity.EmailOtp;
import festify.entity.PasswordResetOtp;

import festify.repository.UserRepository;
import festify.repository.EmailOtpRepository;
import festify.repository.PasswordResetOtpRepository;

import festify.security.JwtService;
import festify.service.AuthService;
import festify.service.EmailService;

@Service
public class AuthServiceImpl implements AuthService 
{

    private final UserRepository userRepository;
    private final EmailOtpRepository emailOtpRepository;
    private final PasswordResetOtpRepository passwordResetOtpRepository;
    private final EmailService emailService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    private final SecureRandom secureRandom = new SecureRandom();

    public AuthServiceImpl(
            UserRepository userRepository,
            EmailOtpRepository emailOtpRepository,
            PasswordResetOtpRepository passwordResetOtpRepository,
            EmailService emailService,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {

        this.userRepository = userRepository;
        this.emailOtpRepository = emailOtpRepository;
        this.passwordResetOtpRepository = passwordResetOtpRepository;
        this.emailService = emailService;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    // 1. Send Registration OTP

    @Override
    @Transactional
    public MessageResponse sendRegistrationOtp(String email)
    {

        email = email.trim().toLowerCase();

        if (userRepository.existsByEmail(email)) {
            throw new RuntimeException("Email already registered");
        }

        String otp = generateOtp();

        EmailOtp emailOtp = new EmailOtp();

        emailOtp.setEmail(email);
        emailOtp.setOtpHash(passwordEncoder.encode(otp));
        emailOtp.setExpiresAt(LocalDateTime.now().plusMinutes(10));
        emailOtp.setUsed(false);
        emailOtp.setVerified(false);

        emailOtpRepository.save(emailOtp);

        emailService.sendRegistrationOtp(email, otp);

        return new MessageResponse("Registration OTP sent successfully");
    }

    // 2. Verify Registration OTP

    @Override
    @Transactional
    public MessageResponse verifyRegistrationOtp(String email, String otp) {

        email = email.trim().toLowerCase();

        EmailOtp emailOtp = emailOtpRepository
                .findTopByEmailAndUsedFalseOrderByCreatedAtDesc(email)
                .orElseThrow(() -> new RuntimeException("OTP not found"));

        if (emailOtp.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new RuntimeException("OTP expired");
        }

        if (!passwordEncoder.matches(otp, emailOtp.getOtpHash())) {
            throw new RuntimeException("Invalid OTP");
        }

        emailOtp.setVerified(true);
        emailOtpRepository.save(emailOtp);

        return new MessageResponse("Email verified successfully");
    }

    // 3. Register User

    @Override
    @Transactional
    public AuthResponse register(RegisterRequest request) {

        String email = request.getEmail().trim().toLowerCase();
        String username = request.getUsername().trim();
        String mobile = request.getMobile().trim();

        if (userRepository.existsByEmail(email)) {
            throw new RuntimeException("Email already registered");
        }

        if (userRepository.existsByUsername(username)) {
            throw new RuntimeException("Username already taken");
        }

        if (userRepository.existsByMobile(mobile)) {
            throw new RuntimeException("Mobile already registered");
        }

        EmailOtp emailOtp = emailOtpRepository
                .findTopByEmailAndVerifiedTrueAndUsedFalseOrderByCreatedAtDesc(email)
                .orElseThrow(() -> new RuntimeException("Please verify your email first"));

        if (emailOtp.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new RuntimeException("Email verification expired. Please verify again");
        }

        User user = new User();

        user.setUsername(username);
        user.setEmail(email);
        user.setMobile(mobile);
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));

        User savedUser = userRepository.save(user);

        emailOtp.setUsed(true);
        emailOtpRepository.save(emailOtp);

        String token = jwtService.generateToken(savedUser.getId(), savedUser.getEmail());

        AuthResponse response = new AuthResponse();

        response.setUserId(savedUser.getId());
        response.setUsername(savedUser.getUsername());
        response.setEmail(savedUser.getEmail());
        response.setMobile(savedUser.getMobile());
        response.setToken(token);
        response.setMessage("Registration successful");

        return response;
    }

    // 4. Login

    @Override
    public AuthResponse login(LoginRequest request) {

        String identifier = request.getIdentifier().trim();

        User user = userRepository.findByEmail(identifier)
                .or(() -> userRepository.findByMobile(identifier))
                .or(() -> userRepository.findByUsername(identifier))
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new RuntimeException("Invalid password");
        }

        String token = jwtService.generateToken(user.getId(), user.getEmail());

        AuthResponse response = new AuthResponse();

        response.setUserId(user.getId());
        response.setUsername(user.getUsername());
        response.setEmail(user.getEmail());
        response.setMobile(user.getMobile());
        response.setToken(token);
        response.setMessage("Login successful");

        return response;
    }

    // 5. Forgot Password

    @Override
    @Transactional
    public MessageResponse forgotPassword(ForgotPasswordRequest request) {

        String email = request.getEmail().trim().toLowerCase();

        Optional<User> optionalUser = userRepository.findByEmail(email);

        if (optionalUser.isEmpty()) {
            return new MessageResponse(
                    "If this email is registered, a password reset OTP will be sent");
        }

        User user = optionalUser.get();

        String otp = generateOtp();

        PasswordResetOtp resetOtp = new PasswordResetOtp();

        resetOtp.setUser(user);
        resetOtp.setOtp(passwordEncoder.encode(otp));
        resetOtp.setExpiresAt(LocalDateTime.now().plusMinutes(10));
        resetOtp.setUsed(false);

        passwordResetOtpRepository.save(resetOtp);

        emailService.sendResetOtp(user.getEmail(), user.getUsername(), otp);

        return new MessageResponse("Password reset OTP sent successfully");
    }

    // 6. Reset Password


@Override
@Transactional
public MessageResponse resetPassword(ResetPasswordRequest request) {

    String email = request.getEmail().trim().toLowerCase();
    String otp = request.getOtp();

    // Find User by email
    User user = userRepository.findByEmail(email)
            .orElseThrow(() -> new RuntimeException("User not found"));

    // Find latest unused OTP
    PasswordResetOtp resetOtp = passwordResetOtpRepository
            .findTopByUser_IdAndUsedFalseOrderByCreatedAtDesc(user.getId())
            .orElseThrow(() -> new RuntimeException("OTP not found"));

    // Check OTP expiry
    if (resetOtp.getExpiresAt().isBefore(LocalDateTime.now())) {
        throw new RuntimeException("OTP expired");
    }

    // Verify OTP
    if (!passwordEncoder.matches(otp, resetOtp.getOtp())) {
        throw new RuntimeException("Invalid OTP");
    }

    // Update password
    user.setPasswordHash(
            passwordEncoder.encode(request.getNewPassword())
    );

    userRepository.save(user);

    // Mark OTP as used
    resetOtp.setUsed(true);
    passwordResetOtpRepository.save(resetOtp);

    return new MessageResponse("Password reset successfully");
}

    // Generate 6-digit OTP

    private String generateOtp() {

        int number = secureRandom.nextInt(100000, 1000000);

        return String.valueOf(number);
    }

    // Placeholder: ResetPasswordRequest must identify the user.
    private Long getUserIdFromOtp(ResetPasswordRequest request) {
        throw new UnsupportedOperationException(
                "ResetPasswordRequest needs an email field to identify the user");
    }
    @Override
    @Transactional(readOnly = true)
    public List<UserResponse> searchUsers(String keyword)
    {
        if (keyword == null || keyword.trim().isEmpty()) {
            return List.of();
        }
        String q = keyword.trim();
        return userRepository
                .findByUsernameContainingIgnoreCaseOrEmailContainingIgnoreCaseOrMobileContainingIgnoreCase(q, q, q)
                .stream()
                .map(u -> new UserResponse(u.getId(), u.getUsername(), u.getEmail(), u.getMobile()))
                .toList();
    }
    @Override
    @Transactional(readOnly = true)
    public UserResponse getProfile(String email) {
        User user = userRepository.findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return new UserResponse(user.getId(), user.getUsername(), user.getEmail(), user.getMobile());
    }

    @Override
    @Transactional
    public UserResponse updateUsername(String email, String newUsername) {
        User user = userRepository.findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        if (newUsername == null || newUsername.trim().isEmpty()) {
            throw new IllegalArgumentException("Username cannot be empty");
        }

        // Instagram format: lowercase, letters/numbers/._ only, 3-30 chars
        String cleaned = newUsername.trim().replaceFirst("^@", "").toLowerCase();
        if (!cleaned.matches("^[a-z0-9._]{3,30}$")) {
            throw new IllegalArgumentException(
                    "Username must be 3-30 characters using only lowercase letters, numbers, dots (.) or underscores (_)");
        }

        if (!cleaned.equalsIgnoreCase(user.getUsername()) && userRepository.existsByUsername(cleaned)) {
            throw new IllegalArgumentException("Username already taken");
        }

        user.setUsername(cleaned);
        User saved = userRepository.save(user);
        return new UserResponse(saved.getId(), saved.getUsername(), saved.getEmail(), saved.getMobile());
    }
}
