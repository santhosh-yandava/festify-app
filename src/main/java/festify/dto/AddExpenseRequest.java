package festify.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public class AddExpenseRequest {

    private String itemName;
    private BigDecimal amount;
    private LocalDate expenseDate;

    public AddExpenseRequest() {
    }

    public AddExpenseRequest(String itemName, BigDecimal amount, LocalDate expenseDate) {
        this.itemName = itemName;
        this.amount = amount;
        this.expenseDate = expenseDate;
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

    public LocalDate getExpenseDate() {
        return expenseDate;
    }

    public void setExpenseDate(LocalDate expenseDate) {
        this.expenseDate = expenseDate;
    }
}