package festify.impl;

import festify.service.EmailService;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class EmailServiceImpl implements EmailService {

    private final JavaMailSender mailSender;
    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${spring.mail.username}")
    private String fromEmail;

    @Value("${brevo.api.key:}")
    private String brevoApiKey;

    public EmailServiceImpl(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    private void sendEmail(String toEmail, String subject, String textBody) {
        if (brevoApiKey != null && !brevoApiKey.isBlank()) {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.set("api-key", brevoApiKey.trim());

            Map<String, Object> payload = Map.of(
                "sender", Map.of("name", "PaisaCircle", "email", fromEmail),
                "to", List.of(Map.of("email", toEmail)),
                "subject", subject,
                "textContent", textBody
            );

            HttpEntity<?> request = new HttpEntity<>(payload, headers);
            restTemplate.postForEntity("https://api.brevo.com/v3/smtp/email", request, String.class);
            return;
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(fromEmail);
        message.setTo(toEmail);
        message.setSubject(subject);
        message.setText(textBody);
        mailSender.send(message);
    }

    @Override
    public void sendRegistrationOtp(String toEmail, String otpCode) {
        sendEmail(
            toEmail,
            "PaisaCircle - Email Verification OTP",
            "Welcome to PaisaCircle!\n\n" +
            "Your email verification OTP is: " + otpCode + "\n" +
            "This OTP will expire in 10 minutes.\n\n" +
            "Please do not share this OTP with anyone.\n\n" +
            "Team PaisaCircle"
        );
    }

    @Override
    public void sendResetOtp(String toEmail, String userName, String otpCode) {
        sendEmail(
            toEmail,
            "PaisaCircle - Password Reset OTP",
            "Hi " + userName + ",\n\n" +
            "Your PaisaCircle password reset OTP is: " + otpCode + "\n" +
            "This OTP will expire in 10 minutes.\n\n" +
            "If you did not request a password reset, please ignore this email.\n\n" +
            "Team PaisaCircle"
        );
    }

    @Override
    @Async
    public void sendSettlementMainPdf(
            Set<String> memberEmails,
            String groupName,
            Long groupId,
            Long settlementId,
            byte[] pdfBytes
    ) {
        if (memberEmails == null || memberEmails.isEmpty() || pdfBytes == null || pdfBytes.length == 0) {
            return;
        }

        String stampTime = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"));
        String safeGroupName = (groupName != null && !groupName.isBlank()) ? groupName : "Group #" + groupId;
        String filename = "paisacircle-group-" + groupId + "-settlement-" + settlementId + ".pdf";
        String subject = "PaisaCircle Settled Report (#" + settlementId + ") - " + safeGroupName;
        String body = "Hi,\n\n"
                + "Group \"" + safeGroupName + "\" has been settled on " + stampTime + ".\n"
                + "The main contributions & expenses proof PDF is attached.\n"
                + "Active balances are now reset to 0 for the next cycle.\n\n"
                + "- PaisaCircle";

        for (String email : memberEmails) {
            if (email == null || email.isBlank()) continue;
            try {
                MimeMessage message = mailSender.createMimeMessage();
                MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
                helper.setFrom(fromEmail);
                helper.setTo(email.trim());
                helper.setSubject(subject);
                helper.setText(body);
                helper.addAttachment(filename, new ByteArrayResource(pdfBytes));
                mailSender.send(message);
            } catch (Exception ex) {
                System.err.println("Failed to email settlement PDF to " + email + ": " + ex.getMessage());
            }
        }
    }
}