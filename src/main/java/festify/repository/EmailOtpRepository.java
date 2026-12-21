
package festify.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import festify.entity.EmailOtp;

public interface EmailOtpRepository extends JpaRepository<EmailOtp, Long> {

    Optional<EmailOtp> findTopByEmailAndUsedFalseOrderByCreatedAtDesc(String email);

    Optional<EmailOtp> findTopByEmailAndVerifiedTrueAndUsedFalseOrderByCreatedAtDesc(String email);
}
