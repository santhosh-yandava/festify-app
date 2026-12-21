package festify.repository;

import festify.entity.GroupFund;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface GroupFundRepository extends JpaRepository<GroupFund, Long> {

    List<GroupFund> findByGroup_GroupIdOrderByFundDateDesc(Long groupId);

    List<GroupFund> findByGroup_GroupIdAndSettlementIdIsNullOrderByFundDateDesc(Long groupId);

    List<GroupFund> findByGroup_GroupIdAndSettlementIdOrderByFundDateDesc(Long groupId, Long settlementId);

    List<GroupFund> findByGroup_GroupIdAndSettlementIdIsNullAndContributorNameContainingIgnoreCaseOrderByFundDateDesc(
            Long groupId, String contributorName);

    List<GroupFund> findByGroup_GroupIdAndSettlementIdIsNullAndItemDescriptionContainingIgnoreCaseOrderByFundDateDesc(
            Long groupId, String itemDescription);

    List<GroupFund> findByGroup_GroupIdAndSettlementIdIsNullAndAddedBy_IdOrderByFundDateDesc(
            Long groupId, Long addedByUserId);

    List<GroupFund> findByGroup_GroupIdAndContributorNameContainingIgnoreCaseOrderByFundDateDesc(
            Long groupId, String contributorName);

    List<GroupFund> findByGroup_GroupIdAndItemDescriptionContainingIgnoreCaseOrderByFundDateDesc(
            Long groupId, String itemDescription);

    List<GroupFund> findByGroup_GroupIdAndAddedBy_IdOrderByFundDateDesc(Long groupId, Long addedByUserId);
}