package festify.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public class AdminBreakdownResponse {

    public static class ContributionItem {
        private Long fundId;
        private String contributorName;
        private BigDecimal amount;
        private String itemDescription;
        private LocalDate date;

        public ContributionItem() {
        }

        public ContributionItem(Long fundId, String contributorName, BigDecimal amount,
                                String itemDescription, LocalDate date) {
            this.fundId = fundId;
            this.contributorName = contributorName;
            this.amount = amount;
            this.itemDescription = itemDescription;
            this.date = date;
        }

        public Long getFundId() {
            return fundId;
        }

        public void setFundId(Long fundId) {
            this.fundId = fundId;
        }

        public String getContributorName() {
            return contributorName;
        }

        public void setContributorName(String contributorName) {
            this.contributorName = contributorName;
        }

        public BigDecimal getAmount() {
            return amount;
        }

        public void setAmount(BigDecimal amount) {
            this.amount = amount;
        }

        public String getItemDescription() {
            return itemDescription;
        }

        public void setItemDescription(String itemDescription) {
            this.itemDescription = itemDescription;
        }

        public LocalDate getDate() {
            return date;
        }

        public void setDate(LocalDate date) {
            this.date = date;
        }
    }

    public static class ExpenseItem {
        private Long expenseId;
        private String itemName;
        private BigDecimal amount;
        private LocalDate date;

        public ExpenseItem() {
        }

        public ExpenseItem(Long expenseId, String itemName, BigDecimal amount, LocalDate date) {
            this.expenseId = expenseId;
            this.itemName = itemName;
            this.amount = amount;
            this.date = date;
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

        public LocalDate getDate() {
            return date;
        }

        public void setDate(LocalDate date) {
            this.date = date;
        }
    }

    private Long adminUserId;
    private String adminUsername;
    private BigDecimal totalContribution;
    private BigDecimal totalExpenses;
    private BigDecimal remainingBalance;
    private List<ContributionItem> contributions;
    private List<ExpenseItem> expenses;

    public AdminBreakdownResponse() {
    }

    public Long getAdminUserId() {
        return adminUserId;
    }

    public void setAdminUserId(Long adminUserId) {
        this.adminUserId = adminUserId;
    }

    public String getAdminUsername() {
        return adminUsername;
    }

    public void setAdminUsername(String adminUsername) {
        this.adminUsername = adminUsername;
    }

    public BigDecimal getTotalContribution() {
        return totalContribution;
    }

    public void setTotalContribution(BigDecimal totalContribution) {
        this.totalContribution = totalContribution;
    }

    public BigDecimal getTotalExpenses() {
        return totalExpenses;
    }

    public void setTotalExpenses(BigDecimal totalExpenses) {
        this.totalExpenses = totalExpenses;
    }

    public BigDecimal getRemainingBalance() {
        return remainingBalance;
    }

    public void setRemainingBalance(BigDecimal remainingBalance) {
        this.remainingBalance = remainingBalance;
    }

    public List<ContributionItem> getContributions() {
        return contributions;
    }

    public void setContributions(List<ContributionItem> contributions) {
        this.contributions = contributions;
    }

    public List<ExpenseItem> getExpenses() {
        return expenses;
    }

    public void setExpenses(List<ExpenseItem> expenses) {
        this.expenses = expenses;
    }
}