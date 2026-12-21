package festify.impl;

import festify.dto.AddFundRequest;
import festify.dto.FundResponse;
import festify.dto.UpdateFundRequest;
import festify.entity.Group;
import festify.entity.GroupFund;
import festify.entity.GroupMember;
import festify.entity.GroupRole;
import festify.entity.User;
import festify.repository.GroupFundRepository;
import festify.repository.GroupMemberRepository;
import festify.repository.GroupRepository;
import festify.repository.UserRepository;
import festify.service.FundService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class FundServiceImpl implements FundService {

    private final GroupFundRepository groupFundRepository;
    private final GroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final UserRepository userRepository;

    public FundServiceImpl(GroupFundRepository groupFundRepository,
                           GroupRepository groupRepository,
                           GroupMemberRepository groupMemberRepository,
                           UserRepository userRepository) {
        this.groupFundRepository = groupFundRepository;
        this.groupRepository = groupRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.userRepository = userRepository;
    }

    @Override
    @Transactional
    public FundResponse addFund(Long groupId, AddFundRequest request, String userEmail) {
        User adminUser = getUserByEmail(userEmail);
        Group group = getGroupById(groupId);
        GroupMember membership = getMembership(groupId, adminUser.getId());

        if (membership.getRole() != GroupRole.ADMIN) {
            throw new IllegalArgumentException("Only group admins can add funds");
        }

        String contributorName = request.getContributorName() != null ? request.getContributorName().trim() : "";
        String itemDescription = request.getItemDescription() != null ? request.getItemDescription().trim() : "";
        BigDecimal cashAmount = request.getCashAmount() != null ? request.getCashAmount() : BigDecimal.ZERO;

        if (contributorName.isEmpty()) {
            throw new IllegalArgumentException("Contributor name is required");
        }
        if (cashAmount.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Cash amount cannot be negative");
        }
        if (cashAmount.compareTo(BigDecimal.ZERO) == 0 && itemDescription.isEmpty()) {
            throw new IllegalArgumentException("Provide either cash amount or item description");
        }

        GroupFund fund = new GroupFund();
        fund.setGroup(group);
        fund.setContributorName(contributorName);
        fund.setCashAmount(cashAmount);
        fund.setItemDescription(itemDescription.isEmpty() ? null : itemDescription);
        fund.setAddedBy(adminUser);

        return mapToResponse(groupFundRepository.save(fund));
    }

    @Override
    @Transactional
    public FundResponse updateFund(Long groupId, Long fundId, UpdateFundRequest request, String userEmail) {
        User adminUser = getUserByEmail(userEmail);
        getGroupById(groupId);
        GroupMember membership = getMembership(groupId, adminUser.getId());

        if (membership.getRole() != GroupRole.ADMIN) {
            throw new IllegalArgumentException("Only group admins can edit funds");
        }

        GroupFund fund = groupFundRepository.findById(fundId)
                .orElseThrow(() -> new IllegalArgumentException("Fund not found"));

        if (!fund.getGroup().getGroupId().equals(groupId)) {
            throw new IllegalArgumentException("Fund does not belong to this group");
        }
        if (fund.getSettlementId() != null) {
            throw new IllegalArgumentException("Cannot edit a settled contribution");
        }

        if (request.getContributorName() != null && !request.getContributorName().trim().isEmpty()) {
            fund.setContributorName(request.getContributorName().trim());
        }
        if (request.getCashAmount() != null) {
            if (request.getCashAmount().compareTo(BigDecimal.ZERO) < 0) {
                throw new IllegalArgumentException("Cash amount cannot be negative");
            }
            fund.setCashAmount(request.getCashAmount());
        }
        if (request.getItemDescription() != null) {
            String desc = request.getItemDescription().trim();
            fund.setItemDescription(desc.isEmpty() ? null : desc);
        }

        fund.setEdited(true);
        fund.setUpdatedAt(LocalDateTime.now());
        fund.setUpdatedByUserId(adminUser.getId());

        return mapToResponse(groupFundRepository.save(fund));
    }

    @Override
    @Transactional(readOnly = true)
    public List<FundResponse> getGroupFunds(Long groupId, String keyword, String userEmail) {
        User user = getUserByEmail(userEmail);
        getGroupById(groupId);
        getMembership(groupId, user.getId());

        List<GroupFund> funds;
        if (keyword == null || keyword.trim().isEmpty()) {
            funds = groupFundRepository.findByGroup_GroupIdAndSettlementIdIsNullOrderByFundDateDesc(groupId);
        } else {
            String trimmedKeyword = keyword.trim();
            List<GroupFund> byContributor = groupFundRepository
                    .findByGroup_GroupIdAndSettlementIdIsNullAndContributorNameContainingIgnoreCaseOrderByFundDateDesc(
                            groupId, trimmedKeyword);
            List<GroupFund> byItem = groupFundRepository
                    .findByGroup_GroupIdAndSettlementIdIsNullAndItemDescriptionContainingIgnoreCaseOrderByFundDateDesc(
                            groupId, trimmedKeyword);

            Map<Long, GroupFund> merged = new LinkedHashMap<>();
            for (GroupFund f : byContributor) merged.put(f.getFundId(), f);
            for (GroupFund f : byItem) merged.put(f.getFundId(), f);

            funds = merged.values().stream()
                    .sorted(Comparator.comparing(GroupFund::getFundDate, Comparator.nullsLast(Comparator.reverseOrder())))
                    .toList();
        }

        return funds.stream().map(this::mapToResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public BigDecimal getTotalFunds(Long groupId, String userEmail) {
        User user = getUserByEmail(userEmail);
        getGroupById(groupId);
        getMembership(groupId, user.getId());

        return groupFundRepository.findByGroup_GroupIdAndSettlementIdIsNullOrderByFundDateDesc(groupId)
                .stream()
                .map(f -> f.getCashAmount() != null ? f.getCashAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private User getUserByEmail(String userEmail) {
        return userRepository.findByEmail(userEmail.trim().toLowerCase())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
    }

    private Group getGroupById(Long groupId) {
        return groupRepository.findById(groupId)
                .orElseThrow(() -> new IllegalArgumentException("Group not found"));
    }

    private GroupMember getMembership(Long groupId, Long userId) {
        return groupMemberRepository.findByGroup_GroupIdAndUser_Id(groupId, userId)
                .orElseThrow(() -> new IllegalArgumentException("You are not a member of this group"));
    }

    private FundResponse mapToResponse(GroupFund fund) {
        String addedByName = fund.getAddedBy() != null ? fund.getAddedBy().getUsername() : null;
        return new FundResponse(
                fund.getFundId(),
                fund.getContributorName(),
                fund.getCashAmount(),
                fund.getItemDescription(),
                addedByName,
                fund.getFundDate()
        );
    }
    @Override
    @Transactional
    public void deleteFund(Long groupId, Long fundId, String userEmail) {
        User adminUser = getUserByEmail(userEmail);
        getGroupById(groupId);
        GroupMember membership = getMembership(groupId, adminUser.getId());

        if (membership.getRole() != GroupRole.ADMIN) {
            throw new IllegalArgumentException("Only group admins can delete funds");
        }

        GroupFund fund = groupFundRepository.findById(fundId)
                .orElseThrow(() -> new IllegalArgumentException("Fund not found"));

        if (!fund.getGroup().getGroupId().equals(groupId)) {
            throw new IllegalArgumentException("Fund does not belong to this group");
        }
        if (fund.getSettlementId() != null) {
            throw new IllegalArgumentException("Cannot delete a settled contribution");
        }

        groupFundRepository.delete(fund);
    }
}