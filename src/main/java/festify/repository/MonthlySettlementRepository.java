package festify.repository;

import festify.entity.MonthlySettlement;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MonthlySettlementRepository extends JpaRepository<MonthlySettlement, Long> {

    List<MonthlySettlement> findByGroup_GroupIdOrderBySettledAtDesc(Long groupId);
}