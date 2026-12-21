package festify.impl;

import festify.dto.AddExpenseRequest;
import festify.dto.ExpenseResponse;
import festify.dto.UpdateExpenseRequest;
import festify.entity.Group;
import festify.entity.GroupExpense;
import festify.entity.GroupMember;
import festify.entity.GroupRole;
import festify.entity.User;
import festify.repository.GroupExpenseRepository;
import festify.repository.GroupMemberRepository;
import festify.repository.GroupRepository;
import festify.repository.UserRepository;
import festify.service.ExpenseService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class ExpenseServiceImpl implements ExpenseService 
{

    private final GroupExpenseRepository groupExpenseRepository;
    private final GroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final UserRepository userRepository;

    public ExpenseServiceImpl(GroupExpenseRepository groupExpenseRepository,
                              GroupRepository groupRepository,
                              GroupMemberRepository groupMemberRepository,
                              UserRepository userRepository) {
        this.groupExpenseRepository = groupExpenseRepository;
        this.groupRepository = groupRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.userRepository = userRepository;
    }

    @Override
    @Transactional
    public ExpenseResponse addExpense(Long groupId, AddExpenseRequest request, String userEmail) {
        User adminUser = getUserByEmail(userEmail);
        Group group = getGroupById(groupId);
        GroupMember membership = getMembership(groupId, adminUser.getId());

        if (membership.getRole() != GroupRole.ADMIN) {
            throw new IllegalArgumentException("Only group admins can add expenses");
        }

        String itemName = request.getItemName() != null ? request.getItemName().trim() : "";
        BigDecimal amount = request.getAmount();
        LocalDate expenseDate = request.getExpenseDate() != null ? request.getExpenseDate() : LocalDate.now();

        if (itemName.isEmpty()) {
            throw new IllegalArgumentException("Expense item name is required");
        }
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Expense amount must be greater than zero");
        }

        GroupExpense expense = new GroupExpense();
        expense.setGroup(group);
        expense.setItemName(itemName);
        expense.setAmount(amount);
        expense.setExpenseDate(expenseDate);
        expense.setAddedBy(adminUser);

        return mapToResponse(groupExpenseRepository.save(expense));
    }

    @Override
    @Transactional
    public ExpenseResponse updateExpense(Long groupId, Long expenseId, UpdateExpenseRequest request, String userEmail) {
        User adminUser = getUserByEmail(userEmail);
        getGroupById(groupId);
        GroupMember membership = getMembership(groupId, adminUser.getId());

        if (membership.getRole() != GroupRole.ADMIN) {
            throw new IllegalArgumentException("Only group admins can edit expenses");
        }

        GroupExpense expense = groupExpenseRepository.findById(expenseId)
                .orElseThrow(() -> new IllegalArgumentException("Expense not found"));

        if (!expense.getGroup().getGroupId().equals(groupId)) {
            throw new IllegalArgumentException("Expense does not belong to this group");
        }
        if (expense.getSettlementId() != null) {
            throw new IllegalArgumentException("Cannot edit a settled expense");
        }

        if (request.getItemName() != null && !request.getItemName().trim().isEmpty()) {
            expense.setItemName(request.getItemName().trim());
        }
        if (request.getAmount() != null) {
            if (request.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
                throw new IllegalArgumentException("Amount must be greater than zero");
            }
            expense.setAmount(request.getAmount());
        }
        if (request.getExpenseDate() != null) {
            expense.setExpenseDate(request.getExpenseDate());
        }

        expense.setEdited(true);
        expense.setUpdatedAt(LocalDateTime.now());
        expense.setUpdatedByUserId(adminUser.getId());

        return mapToResponse(groupExpenseRepository.save(expense));
    }

    @Override
    @Transactional(readOnly = true)
    public List<ExpenseResponse> getGroupExpenses(Long groupId, String keyword, String userEmail) {
        User user = getUserByEmail(userEmail);
        getGroupById(groupId);
        getMembership(groupId, user.getId());

        List<GroupExpense> expenses;
        if (keyword == null || keyword.trim().isEmpty()) {
            expenses = groupExpenseRepository.findByGroup_GroupIdAndSettlementIdIsNullOrderByExpenseDateDesc(groupId);
        } else {
            expenses = groupExpenseRepository
                    .findByGroup_GroupIdAndSettlementIdIsNullAndItemNameContainingIgnoreCaseOrderByExpenseDateDesc(
                            groupId, keyword.trim());
        }

        return expenses.stream().map(this::mapToResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public BigDecimal getTotalExpenses(Long groupId, String userEmail) {
        User user = getUserByEmail(userEmail);
        getGroupById(groupId);
        getMembership(groupId, user.getId());

        return groupExpenseRepository.findByGroup_GroupIdAndSettlementIdIsNullOrderByExpenseDateDesc(groupId)
                .stream()
                .map(e -> e.getAmount() != null ? e.getAmount() : BigDecimal.ZERO)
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

    private ExpenseResponse mapToResponse(GroupExpense expense) {
        String addedByName = expense.getAddedBy() != null ? expense.getAddedBy().getUsername() : null;
        return new ExpenseResponse(
                expense.getExpenseId(),
                expense.getItemName(),
                expense.getAmount(),
                addedByName,
                expense.getExpenseDate()
        );
    }
    @Override
    @Transactional
    public void deleteExpense(Long groupId, Long expenseId, String userEmail) {
        User adminUser = getUserByEmail(userEmail);
        getGroupById(groupId);
        GroupMember membership = getMembership(groupId, adminUser.getId());

        if (membership.getRole() != GroupRole.ADMIN) {
            throw new IllegalArgumentException("Only group admins can delete expenses");
        }

        GroupExpense expense = groupExpenseRepository.findById(expenseId)
                .orElseThrow(() -> new IllegalArgumentException("Expense not found"));

        if (!expense.getGroup().getGroupId().equals(groupId)) {
            throw new IllegalArgumentException("Expense does not belong to this group");
        }
        if (expense.getSettlementId() != null) {
            throw new IllegalArgumentException("Cannot delete a settled expense");
        }

        groupExpenseRepository.delete(expense);
    }
}