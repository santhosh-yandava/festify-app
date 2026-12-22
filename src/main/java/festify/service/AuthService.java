
package festify.service;

import java.util.List;

import festify.dto.AuthResponse;
import festify.dto.ForgotPasswordRequest;
import festify.dto.LoginRequest;
import festify.dto.RegisterRequest;
import festify.dto.ResetPasswordRequest;
import festify.dto.UserResponse;
import festify.dto.MessageResponse;

public interface AuthService {

    AuthResponse register(RegisterRequest request);

    AuthResponse login(LoginRequest request);

    MessageResponse forgotPassword(ForgotPasswordRequest request);

    MessageResponse resetPassword(ResetPasswordRequest request);

    MessageResponse sendRegistrationOtp(String email);

    MessageResponse verifyRegistrationOtp(String email, String otp);
    
    List<UserResponse> searchUsers(String keyword);
    
    UserResponse getProfile(String email);
    
    UserResponse updateUsername(String email, String newUsername);

}
