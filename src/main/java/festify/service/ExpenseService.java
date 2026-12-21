package festify.service;

import festify.dto.AddExpenseRequest;
import festify.dto.ExpenseResponse;
import festify.dto.UpdateExpenseRequest;

import java.math.BigDecimal;
import java.util.List;

public interface ExpenseService {
    ExpenseResponse addExpense(Long groupId, AddExpenseRequest request, String userEmail);
    ExpenseResponse updateExpense(Long groupId, Long expenseId, UpdateExpenseRequest request, String userEmail);
    void deleteExpense(Long groupId, Long expenseId, String userEmail);
    List<ExpenseResponse> getGroupExpenses(Long groupId, String keyword, String userEmail);
    BigDecimal getTotalExpenses(Long groupId, String userEmail);
}