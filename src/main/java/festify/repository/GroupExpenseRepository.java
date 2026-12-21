package festify.repository;

import festify.entity.GroupExpense;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface GroupExpenseRepository extends JpaRepository<GroupExpense, Long> {

    List<GroupExpense> findByGroup_GroupIdOrderByExpenseDateDesc(Long groupId);

    List<GroupExpense> findByGroup_GroupIdAndSettlementIdIsNullOrderByExpenseDateDesc(Long groupId);

    List<GroupExpense> findByGroup_GroupIdAndSettlementIdOrderByExpenseDateDesc(Long groupId, Long settlementId);

    List<GroupExpense> findByGroup_GroupIdAndSettlementIdIsNullAndItemNameContainingIgnoreCaseOrderByExpenseDateDesc(
            Long groupId, String itemName);

    List<GroupExpense> findByGroup_GroupIdAndSettlementIdIsNullAndAddedBy_IdOrderByExpenseDateDesc(
            Long groupId, Long addedByUserId);

    List<GroupExpense> findByGroup_GroupIdAndItemNameContainingIgnoreCaseOrderByExpenseDateDesc(
            Long groupId, String itemName);

    List<GroupExpense> findByGroup_GroupIdAndAddedBy_IdOrderByExpenseDateDesc(Long groupId, Long addedByUserId);
}