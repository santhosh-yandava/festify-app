package festify.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "monthly_settlements")
public class MonthlySettlement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "group_id", nullable = false)
    private Group group;

    @Column(name = "total_contributions", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalContributions;

    @Column(name = "total_expenses", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalExpenses;

    @Column(name = "remaining_balance", nullable = false, precision = 12, scale = 2)
    private BigDecimal remainingBalance;

    @Column(name = "settled_by_user_id", nullable = false)
    private Long settledByUserId;

    @Column(name = "settled_at", nullable = false, updatable = false)
    private LocalDateTime settledAt;

    @PrePersist
    protected void onCreate() {
        this.settledAt = LocalDateTime.now();
    }

    // getters & setters
    public Long getId() { return id; }
    public Group getGroup() { return group; }
    public void setGroup(Group group) { this.group = group; }
    public BigDecimal getTotalContributions() { return totalContributions; }
    public void setTotalContributions(BigDecimal totalContributions) { this.totalContributions = totalContributions; }
    public BigDecimal getTotalExpenses() { return totalExpenses; }
    public void setTotalExpenses(BigDecimal totalExpenses) { this.totalExpenses = totalExpenses; }
    public BigDecimal getRemainingBalance() { return remainingBalance; }
    public void setRemainingBalance(BigDecimal remainingBalance) { this.remainingBalance = remainingBalance; }
    public Long getSettledByUserId() { return settledByUserId; }
    public void setSettledByUserId(Long settledByUserId) { this.settledByUserId = settledByUserId; }
    public LocalDateTime getSettledAt() { return settledAt; }
}