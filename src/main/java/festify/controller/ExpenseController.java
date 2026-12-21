package festify.controller;

import festify.dto.AddExpenseRequest;
import festify.dto.ExpenseResponse;
import festify.dto.MessageResponse;
import festify.dto.UpdateExpenseRequest;
import festify.service.ExpenseService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/groups/{groupId}/expenses")
public class ExpenseController {

    private final ExpenseService expenseService;

    public ExpenseController(ExpenseService expenseService) {
        this.expenseService = expenseService;
    }

    @PostMapping
    public ResponseEntity<ExpenseResponse> addExpense(
            @PathVariable Long groupId,
            @RequestBody AddExpenseRequest request,
            Authentication authentication) {
        ExpenseResponse created = expenseService.addExpense(groupId, request, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PatchMapping("/{expenseId}")
    public ResponseEntity<ExpenseResponse> updateExpense(
            @PathVariable Long groupId,
            @PathVariable Long expenseId,
            @RequestBody UpdateExpenseRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(expenseService.updateExpense(groupId, expenseId, request, authentication.getName()));
    }

    @DeleteMapping("/{expenseId}")
    public ResponseEntity<MessageResponse> deleteExpense(
            @PathVariable Long groupId,
            @PathVariable Long expenseId,
            Authentication authentication) {
        expenseService.deleteExpense(groupId, expenseId, authentication.getName());
        return ResponseEntity.ok(new MessageResponse("Expense deleted"));
    }

    @GetMapping
    public ResponseEntity<List<ExpenseResponse>> getGroupExpenses(
            @PathVariable Long groupId,
            @RequestParam(required = false) String keyword,
            Authentication authentication) {
        List<ExpenseResponse> expenses = expenseService.getGroupExpenses(
                groupId, keyword, authentication.getName());
        return ResponseEntity.ok(expenses);
    }

    @GetMapping("/total")
    public ResponseEntity<BigDecimal> getTotalExpenses(
            @PathVariable Long groupId,
            Authentication authentication) {
        BigDecimal total = expenseService.getTotalExpenses(groupId, authentication.getName());
        return ResponseEntity.ok(total);
    }
}