package festify.impl;

import festify.dto.AdminBreakdownResponse;
import festify.dto.AdminTrackingResponse;
import festify.dto.CreateGroupRequest;
import festify.dto.GroupMemberResponse;
import festify.dto.GroupResponse;
import festify.entity.Group;
import festify.entity.GroupChatMessage;
import festify.entity.GroupExpense;
import festify.entity.GroupFund;
import festify.entity.GroupMember;
import festify.entity.GroupRole;
import festify.entity.MonthlySettlement;
import festify.entity.User;
import festify.repository.GroupChatMessageRepository;
import festify.repository.GroupExpenseRepository;
import festify.repository.GroupFundRepository;
import festify.repository.GroupMemberRepository;
import festify.repository.GroupRepository;
import festify.repository.MonthlySettlementRepository;
import festify.repository.UserRepository;
import festify.service.EmailService;
import festify.service.GroupService;
import festify.service.PdfReportService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class GroupServiceImpl implements GroupService {

    private final GroupExpenseRepository groupExpenseRepository;
    private final GroupFundRepository groupFundRepository;
    private final GroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final GroupChatMessageRepository groupChatMessageRepository;
    private final UserRepository userRepository;
    private final MonthlySettlementRepository monthlySettlementRepository;
    private final PdfReportService pdfReportService;
    private final EmailService emailService;

    public GroupServiceImpl(
            GroupRepository groupRepository,
            GroupMemberRepository groupMemberRepository,
            GroupChatMessageRepository groupChatMessageRepository,
            UserRepository userRepository,
            GroupFundRepository groupFundRepository,
            GroupExpenseRepository groupExpenseRepository,
            MonthlySettlementRepository monthlySettlementRepository,
            PdfReportService pdfReportService,
            EmailService emailService
    ) {
        this.groupRepository = groupRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.groupChatMessageRepository = groupChatMessageRepository;
        this.userRepository = userRepository;
        this.groupFundRepository = groupFundRepository;
        this.groupExpenseRepository = groupExpenseRepository;
        this.monthlySettlementRepository = monthlySettlementRepository;
        this.pdfReportService = pdfReportService;
        this.emailService = emailService;
    }

    @Override
    @Transactional
    public GroupResponse createGroup(CreateGroupRequest request, String userEmail) {
        if (request == null || request.getGroupName() == null || request.getGroupName().trim().isEmpty()) {
            throw new IllegalArgumentException("Group name is required");
        }

        String groupName = request.getGroupName().trim();
        User creator = findUserByEmail(userEmail);

        Group group = new Group();
        group.setGroupName(groupName);
        group.setCreatedBy(creator);
        Group savedGroup = groupRepository.save(group);

        GroupMember adminMember = new GroupMember();
        adminMember.setGroup(savedGroup);
        adminMember.setUser(creator);
        adminMember.setRole(GroupRole.ADMIN);
        adminMember.setActive(true);
        adminMember.setHiddenForUser(false);
        groupMemberRepository.save(adminMember);

        List<Long> memberIds = request.getMemberIds();
        if (memberIds != null && !memberIds.isEmpty()) {
            Set<Long> addedUserIds = new HashSet<>();
            addedUserIds.add(creator.getId());

            for (Long memberId : memberIds) {
                if (memberId == null || addedUserIds.contains(memberId)) continue;
                User memberUser = userRepository.findById(memberId)
                        .orElseThrow(() -> new IllegalArgumentException("Selected user not found: " + memberId));

                GroupMember member = new GroupMember();
                member.setGroup(savedGroup);
                member.setUser(memberUser);
                member.setRole(GroupRole.MEMBER);
                member.setActive(true);
                member.setHiddenForUser(false);
                groupMemberRepository.save(member);
                addedUserIds.add(memberId);
            }
        }

        return mapToResponse(savedGroup, GroupRole.ADMIN);
    }

    @Override
    @Transactional(readOnly = true)
    public List<GroupResponse> getMyGroups(String userEmail) {
        User user = findUserByEmail(userEmail);
        Long userId = user.getId();

        return groupMemberRepository.findByUser_IdOrderByJoinedAtDesc(userId)
                .stream()
                .filter(m -> !m.isHiddenForUser())
                .map(m -> buildGroupResponseWithChatMeta(m, userId))
                .sorted((a, b) -> {
                    LocalDateTime timeA = a.getLastMessageAt() != null ? a.getLastMessageAt() : a.getUpdatedAt();
                    LocalDateTime timeB = b.getLastMessageAt() != null ? b.getLastMessageAt() : b.getUpdatedAt();

                    if (timeA != null && timeB != null) {
                        int cmp = timeB.compareTo(timeA);
                        if (cmp != 0) return cmp;
                    } else if (timeB != null) {
                        return 1;
                    } else if (timeA != null) {
                        return -1;
                    }

                    Long msgA = a.getLastMessageId() != null ? a.getLastMessageId() : 0L;
                    Long msgB = b.getLastMessageId() != null ? b.getLastMessageId() : 0L;
                    int msgCmp = msgB.compareTo(msgA);
                    if (msgCmp != 0) return msgCmp;

                    return Long.compare(
                            b.getGroupId() != null ? b.getGroupId() : 0L,
                            a.getGroupId() != null ? a.getGroupId() : 0L
                    );
                })
                .collect(Collectors.toList());
    }

    private GroupResponse buildGroupResponseWithChatMeta(GroupMember membership, Long userId) {
        Group group = membership.getGroup();
        GroupResponse response = mapToResponse(group, membership.isActive() ? membership.getRole() : null);

        java.util.Optional<GroupChatMessage> latestOpt =
                groupChatMessageRepository.findTopByGroupIdOrderByMessageIdDesc(group.getGroupId());

        if (latestOpt.isPresent()) {
            GroupChatMessage latest = latestOpt.get();
            response.setLastMessageId(latest.getMessageId());
            response.setLastMessageAt(latest.getCreatedAt());

            Long lastReadId = membership.getLastReadMessageId() != null
                    ? membership.getLastReadMessageId()
                    : 0L;

            boolean isOtherSender = latest.getSenderId() == null || !latest.getSenderId().equals(userId);
            boolean unread = membership.isActive()
                    && isOtherSender
                    && latest.getMessageId() != null
                    && latest.getMessageId() > lastReadId;

            response.setHasUnreadMessages(unread);
        } else {
            response.setHasUnreadMessages(false);
        }

        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public List<GroupResponse> searchMyGroups(String userEmail, String query) {
        List<GroupResponse> allGroups = getMyGroups(userEmail);
        if (query == null || query.trim().isEmpty()) return allGroups;
        String keyword = query.trim().toLowerCase();
        return allGroups.stream()
                .filter(g -> g.getGroupName() != null && g.getGroupName().toLowerCase().contains(keyword))
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public GroupResponse getGroupDetails(Long groupId, String userEmail) {
        User user = findUserByEmail(userEmail);
        GroupMember membership = requireMember(groupId, user.getId());
        return mapToResponse(membership.getGroup(), membership.isActive() ? membership.getRole() : null);
    }

    @Override
    @Transactional
    public GroupResponse updateGroupName(Long groupId, String newGroupName, String userEmail) {
        User actor = findUserByEmail(userEmail);
        Group group = findGroupById(groupId);
        requireAdmin(groupId, actor.getId());

        if (newGroupName == null || newGroupName.trim().isEmpty()) {
            throw new IllegalArgumentException("Group name cannot be empty");
        }

        group.setGroupName(newGroupName.trim());
        Group saved = groupRepository.save(group);
        return mapToResponse(saved, GroupRole.ADMIN);
    }

    @Override
    @Transactional(readOnly = true)
    public List<GroupMemberResponse> getGroupMembers(Long groupId, String userEmail) {
        User currentUser = findUserByEmail(userEmail);
        Group group = findGroupById(groupId);
        requireMember(groupId, currentUser.getId());

        Long creatorId = group.getCreatedBy().getId();
        return groupMemberRepository.findByGroup_GroupIdOrderByJoinedAtAsc(groupId)
                .stream()
                .filter(GroupMember::isActive)
                .map(m -> toMemberResponse(m, creatorId))
                .toList();
    }

    @Override
    @Transactional
    public List<GroupMemberResponse> addGroupMembers(Long groupId, List<Long> memberIds, String userEmail) {
        User actor = findUserByEmail(userEmail);
        Group group = findGroupById(groupId);
        requireAdmin(groupId, actor.getId());

        if (memberIds == null || memberIds.isEmpty()) {
            throw new IllegalArgumentException("Please select at least one user to add");
        }

        for (Long userId : memberIds) {
            if (userId == null) continue;
            var existingOpt = groupMemberRepository.findByGroup_GroupIdAndUser_Id(groupId, userId);
            if (existingOpt.isPresent()) {
                GroupMember existing = existingOpt.get();
                if (!existing.isActive()) {
                    existing.setActive(true);
                    existing.setLeftAt(null);
                    existing.setHiddenForUser(false);
                    existing.setRole(GroupRole.MEMBER);
                    groupMemberRepository.save(existing);
                }
            } else {
                User candidate = userRepository.findById(userId)
                        .orElseThrow(() -> new IllegalArgumentException("User not found with ID: " + userId));
                GroupMember newMember = new GroupMember();
                newMember.setGroup(group);
                newMember.setUser(candidate);
                newMember.setRole(GroupRole.MEMBER);
                newMember.setActive(true);
                newMember.setHiddenForUser(false);
                groupMemberRepository.save(newMember);
            }
        }

        Long creatorId = group.getCreatedBy().getId();
        return groupMemberRepository.findByGroup_GroupIdOrderByJoinedAtAsc(groupId)
                .stream()
                .filter(GroupMember::isActive)
                .map(m -> toMemberResponse(m, creatorId))
                .toList();
    }

    @Override
    @Transactional
    public GroupMemberResponse updateMemberRole(Long groupId, Long targetUserId, String newRole, String userEmail) {
        User actor = findUserByEmail(userEmail);
        Group group = findGroupById(groupId);
        requireAdmin(groupId, actor.getId());

        if (newRole == null) {
            throw new IllegalArgumentException("Role is required");
        }

        GroupRole parsedRole;
        try {
            parsedRole = GroupRole.valueOf(newRole.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Invalid role. Use ADMIN or MEMBER");
        }

        GroupMember targetMember = groupMemberRepository.findByGroup_GroupIdAndUser_Id(groupId, targetUserId)
                .orElseThrow(() -> new IllegalArgumentException("Member not found in this group"));

        if (!targetMember.isActive()) {
            throw new IllegalArgumentException("Cannot change role of a member who left the group");
        }

        targetMember.setRole(parsedRole);
        GroupMember saved = groupMemberRepository.save(targetMember);
        ensureAtLeastOneActiveAdmin(groupId);

        Long creatorId = group.getCreatedBy().getId();
        GroupMember refreshed = groupMemberRepository.findByGroup_GroupIdAndUser_Id(groupId, targetUserId).orElse(saved);
        return toMemberResponse(refreshed, creatorId);
    }

    @Override
    @Transactional
    public void removeMember(Long groupId, Long targetUserId, String userEmail) {
        User actor = findUserByEmail(userEmail);
        Group group = findGroupById(groupId);
        requireAdmin(groupId, actor.getId());

        GroupMember targetMember = groupMemberRepository.findByGroup_GroupIdAndUser_Id(groupId, targetUserId)
                .orElseThrow(() -> new IllegalArgumentException("Member not found in this group"));

        if (targetMember.isActive()) {
            targetMember.setActive(false);
            targetMember.setLeftAt(LocalDateTime.now());
            targetMember.setRole(GroupRole.MEMBER);
            groupMemberRepository.save(targetMember);
            groupMemberRepository.flush();
            appendLeaveSystemMessage(group, targetMember.getUser());
            ensureAtLeastOneActiveAdmin(groupId);
        }
    }

    @Override
    @Transactional
    public void leaveGroup(Long groupId, String userEmail) {
        User currentUser = findUserByEmail(userEmail);
        Group group = findGroupById(groupId);

        GroupMember membership = requireMember(groupId, currentUser.getId());
        if (!membership.isActive()) {
            return;
        }

        membership.setActive(false);
        membership.setLeftAt(LocalDateTime.now());
        membership.setHiddenForUser(false);
        membership.setRole(GroupRole.MEMBER);
        groupMemberRepository.save(membership);
        groupMemberRepository.flush();

        appendLeaveSystemMessage(group, currentUser);
        ensureAtLeastOneActiveAdmin(groupId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AdminTrackingResponse> getAdminTracking(Long groupId, String userEmail) {
        User currentUser = findUserByEmail(userEmail);
        findGroupById(groupId);
        requireMember(groupId, currentUser.getId());

        List<GroupMember> admins = groupMemberRepository.findByGroup_GroupIdOrderByJoinedAtAsc(groupId)
                .stream()
                .filter(m -> m.isActive() && m.getRole() == GroupRole.ADMIN)
                .toList();

        List<AdminTrackingResponse> result = new ArrayList<>();
        for (GroupMember adminMember : admins) {
            User admin = adminMember.getUser();
            BigDecimal contribSum = sumAdminContributions(groupId, admin.getId());
            BigDecimal expenseSum = sumAdminExpenses(groupId, admin.getId());
            result.add(new AdminTrackingResponse(
                    admin.getId(),
                    admin.getUsername(),
                    admin.getEmail(),
                    contribSum,
                    expenseSum,
                    contribSum.subtract(expenseSum)
            ));
        }
        return result;
    }

    @Override
    @Transactional(readOnly = true)
    public AdminBreakdownResponse getAdminBreakdown(Long groupId, Long adminUserId, String userEmail) {
        User currentUser = findUserByEmail(userEmail);
        findGroupById(groupId);
        requireMember(groupId, currentUser.getId());

        GroupMember targetAdmin = groupMemberRepository.findByGroup_GroupIdAndUser_Id(groupId, adminUserId)
                .orElseThrow(() -> new IllegalArgumentException("Admin not found in this group"));

        if (!targetAdmin.isActive() || targetAdmin.getRole() != GroupRole.ADMIN) {
            throw new IllegalArgumentException("Selected user is not an active group admin");
        }

        List<AdminBreakdownResponse.ContributionItem> contributions = getAdminContributionItems(groupId, adminUserId);
        List<AdminBreakdownResponse.ExpenseItem> expenses = getAdminExpenseItems(groupId, adminUserId);

        BigDecimal totalContrib = contributions.stream()
                .map(c -> c.getAmount() != null ? c.getAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalExp = expenses.stream()
                .map(e -> e.getAmount() != null ? e.getAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        AdminBreakdownResponse response = new AdminBreakdownResponse();
        response.setAdminUserId(targetAdmin.getUser().getId());
        response.setAdminUsername(targetAdmin.getUser().getUsername());
        response.setTotalContribution(totalContrib);
        response.setTotalExpenses(totalExp);
        response.setRemainingBalance(totalContrib.subtract(totalExp));
        response.setContributions(contributions);
        response.setExpenses(expenses);
        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public byte[] generateGroupReportPdf(Long groupId, String userEmail) {
        User currentUser = findUserByEmail(userEmail);
        Group group = findGroupById(groupId);
        GroupMember membership = requireMember(groupId, currentUser.getId());

        List<AdminTrackingResponse> admins = getAdminTracking(groupId, userEmail);
        List<GroupFund> funds = groupFundRepository
                .findByGroup_GroupIdAndSettlementIdIsNullOrderByFundDateDesc(groupId);
        List<GroupExpense> expenses = groupExpenseRepository
                .findByGroup_GroupIdAndSettlementIdIsNullOrderByExpenseDateDesc(groupId);

        if (!membership.isActive() && membership.getLeftAt() != null) {
            LocalDateTime cutoff = membership.getLeftAt();
            funds = funds.stream()
                    .filter(f -> f.getFundDate() == null || !f.getFundDate().isAfter(cutoff))
                    .toList();
            expenses = expenses.stream()
                    .filter(e -> e.getExpenseDate() == null || !e.getExpenseDate().atStartOfDay().isAfter(cutoff))
                    .toList();
        }

        return pdfReportService.generateGroupReportPdf(group, admins, funds, expenses);
    }

    @Override
    @Transactional
    public void settleAndResetMonth(Long groupId, String userEmail) {
        User currentUser = findUserByEmail(userEmail);
        Group group = findGroupById(groupId);
        requireAdmin(groupId, currentUser.getId());

        List<GroupFund> funds = groupFundRepository
                .findByGroup_GroupIdAndSettlementIdIsNullOrderByFundDateDesc(groupId);
        List<GroupExpense> expenses = groupExpenseRepository
                .findByGroup_GroupIdAndSettlementIdIsNullOrderByExpenseDateDesc(groupId);

        BigDecimal totalContrib = funds.stream()
                .map(f -> f.getCashAmount() != null ? f.getCashAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalExp = expenses.stream()
                .map(e -> e.getAmount() != null ? e.getAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        MonthlySettlement settlement = new MonthlySettlement();
        settlement.setGroup(group);
        settlement.setTotalContributions(totalContrib);
        settlement.setTotalExpenses(totalExp);
        settlement.setRemainingBalance(totalContrib.subtract(totalExp));
        settlement.setSettledByUserId(currentUser.getId());
        MonthlySettlement savedSettlement = monthlySettlementRepository.save(settlement);

        for (GroupFund f : funds) {
            f.setSettlementId(savedSettlement.getId());
        }
        for (GroupExpense e : expenses) {
            e.setSettlementId(savedSettlement.getId());
        }
        groupFundRepository.saveAll(funds);
        groupExpenseRepository.saveAll(expenses);

        List<AdminTrackingResponse> admins = getAdminTracking(groupId, userEmail);
        byte[] pdfBytes = pdfReportService.generateGroupReportPdf(group, admins, funds, expenses);

        Set<String> activeMemberEmails = groupMemberRepository
                .findByGroup_GroupIdAndActiveTrueOrderByJoinedAtAsc(groupId)
                .stream()
                .map(m -> m.getUser().getEmail())
                .filter(email -> email != null && !email.isBlank())
                .collect(Collectors.toSet());

        emailService.sendSettlementMainPdf(
                activeMemberEmails,
                group.getGroupName(),
                groupId,
                savedSettlement.getId(),
                pdfBytes
        );
    }

    private void appendLeaveSystemMessage(Group group, User user) {
        GroupChatMessage systemMsg = new GroupChatMessage();
        systemMsg.setGroupId(group.getGroupId());
        systemMsg.setSenderId(user.getId());
        systemMsg.setSenderName(user.getUsername());
        systemMsg.setSenderRole("SYSTEM");
        systemMsg.setContent(user.getUsername() + " left the group");
        groupChatMessageRepository.save(systemMsg);
    }

    private BigDecimal sumAdminContributions(Long groupId, Long adminUserId) {
        return groupFundRepository
                .findByGroup_GroupIdAndSettlementIdIsNullAndAddedBy_IdOrderByFundDateDesc(groupId, adminUserId)
                .stream()
                .map(f -> f.getCashAmount() != null ? f.getCashAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private BigDecimal sumAdminExpenses(Long groupId, Long adminUserId) {
        return groupExpenseRepository
                .findByGroup_GroupIdAndSettlementIdIsNullAndAddedBy_IdOrderByExpenseDateDesc(groupId, adminUserId)
                .stream()
                .map(e -> e.getAmount() != null ? e.getAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private List<AdminBreakdownResponse.ContributionItem> getAdminContributionItems(Long groupId, Long adminUserId) {
        return groupFundRepository
                .findByGroup_GroupIdAndSettlementIdIsNullAndAddedBy_IdOrderByFundDateDesc(groupId, adminUserId)
                .stream()
                .map(f -> new AdminBreakdownResponse.ContributionItem(
                        f.getFundId(),
                        f.getContributorName(),
                        f.getCashAmount() != null ? f.getCashAmount() : BigDecimal.ZERO,
                        f.getItemDescription(),
                        f.getFundDate() != null ? f.getFundDate().toLocalDate() : null
                ))
                .toList();
    }

    private List<AdminBreakdownResponse.ExpenseItem> getAdminExpenseItems(Long groupId, Long adminUserId) {
        return groupExpenseRepository
                .findByGroup_GroupIdAndSettlementIdIsNullAndAddedBy_IdOrderByExpenseDateDesc(groupId, adminUserId)
                .stream()
                .map(e -> new AdminBreakdownResponse.ExpenseItem(
                        e.getExpenseId(),
                        e.getItemName(),
                        e.getAmount() != null ? e.getAmount() : BigDecimal.ZERO,
                        e.getExpenseDate()
                ))
                .toList();
    }

    private GroupResponse mapToResponse(Group group, GroupRole role) {
        GroupResponse response = new GroupResponse();
        response.setGroupId(group.getGroupId());
        response.setGroupName(group.getGroupName());
        response.setRole(role != null ? role.name() : "LEFT");
        response.setCreatedByUserId(group.getCreatedBy().getId());
        response.setCreatedAt(group.getCreatedAt());
        response.setUpdatedAt(group.getUpdatedAt());
        return response;
    }

    private User findUserByEmail(String email) {
        return userRepository.findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
    }

    private Group findGroupById(Long groupId) {
        return groupRepository.findById(groupId)
                .orElseThrow(() -> new IllegalArgumentException("Group not found"));
    }

    private GroupMember requireMember(Long groupId, Long userId) {
        return groupMemberRepository.findByGroup_GroupIdAndUser_Id(groupId, userId)
                .orElseThrow(() -> new IllegalArgumentException("You are not a member of this group"));
    }

    private void requireAdmin(Long groupId, Long userId) {
        GroupMember member = requireMember(groupId, userId);
        if (!member.isActive() || member.getRole() != GroupRole.ADMIN) {
            throw new IllegalArgumentException("Only active group admins can perform this action");
        }
    }

    private void ensureAtLeastOneActiveAdmin(Long groupId) {
        List<GroupMember> activeMembers = groupMemberRepository.findByGroup_GroupIdAndActiveTrueOrderByJoinedAtAsc(groupId);
        boolean hasAdmin = activeMembers.stream().anyMatch(m -> m.getRole() == GroupRole.ADMIN);
        if (!hasAdmin && !activeMembers.isEmpty()) {
            GroupMember firstJoined = activeMembers.get(0);
            firstJoined.setRole(GroupRole.ADMIN);
            groupMemberRepository.save(firstJoined);
        }
    }

    private GroupMemberResponse toMemberResponse(GroupMember m, Long creatorId) {
        return new GroupMemberResponse(
                m.getUser().getId(),
                m.getUser().getUsername(),
                m.getUser().getEmail(),
                m.getUser().getMobile(),
                m.getRole().name(),
                m.getUser().getId().equals(creatorId),
                m.getJoinedAt()
        );
    }

    @Override
    @Transactional
    public String deleteGroupFromDashboard(Long groupId, String userEmail) {
        User user = findUserByEmail(userEmail);
        GroupMember membership = requireMember(groupId, user.getId());

        if (membership.isActive()) {
            membership.setChatClearedAt(LocalDateTime.now());
            membership.setHiddenForUser(true);
            groupMemberRepository.save(membership);
            return "Group removed from dashboard until new message";
        }

        groupMemberRepository.delete(membership);
        groupMemberRepository.flush();
        return "Group deleted from database";
    }
}