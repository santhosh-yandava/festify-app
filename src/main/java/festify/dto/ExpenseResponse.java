package festify.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public class ExpenseResponse {

    private Long expenseId;
    private String itemName;
    private BigDecimal amount;
    private String addedByUsername;
    private LocalDate expenseDate;

    public ExpenseResponse() {
    }

    public ExpenseResponse(Long expenseId, String itemName, BigDecimal amount,
                           String addedByUsername, LocalDate expenseDate) {
        this.expenseId = expenseId;
        this.itemName = itemName;
        this.amount = amount;
        this.addedByUsername = addedByUsername;
        this.expenseDate = expenseDate;
    }

    public Long getExpenseId() {
        return expenseId;
    }

    public void setExpenseId(Long expenseId) {
        this.expenseId = expenseId;
    }

    public String getItemName() {
        return itemName;
    }

    public void setItemName(String itemName) {
        this.itemName = itemName;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public void setAmount(BigDecimal amount) {
        this.amount = amount;
    }

    public String getAddedByUsername() {
        return addedByUsername;
    }

    public void setAddedByUsername(String addedByUsername) {
        this.addedByUsername = addedByUsername;
    }

    public LocalDate getExpenseDate() {
        return expenseDate;
    }

    public void setExpenseDate(LocalDate expenseDate) {
        this.expenseDate = expenseDate;
    }
}