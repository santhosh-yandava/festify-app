package festify.dto;

import java.math.BigDecimal;

public class AdminTrackingResponse {

    private Long userId;
    private String username;
    private String email;
    private BigDecimal totalContribution;
    private BigDecimal totalExpenses;
    private BigDecimal remainingBalance;

    public AdminTrackingResponse() {
    }

    public AdminTrackingResponse(Long userId, String username, String email,
                                 BigDecimal totalContribution, BigDecimal totalExpenses,
                                 BigDecimal remainingBalance) {
        this.userId = userId;
        this.username = username;
        this.email = email;
        this.totalContribution = totalContribution;
        this.totalExpenses = totalExpenses;
        this.remainingBalance = remainingBalance;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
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
}