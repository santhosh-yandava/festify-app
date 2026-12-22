package PaisaCircle.service;

import java.util.Set;

public interface EmailService {

    void sendRegistrationOtp(String toEmail, String otpCode);

    void sendResetOtp(String toEmail, String userName, String otpCode);

    void sendSettlementMainPdf(
            Set<String> memberEmails,
            String groupName,
            Long groupId,
            Long settlementId,
            byte[] pdfBytes
    );
}