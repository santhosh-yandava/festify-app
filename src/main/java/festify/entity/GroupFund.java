package festify.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "group_funds")
public class GroupFund {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "fund_id")
    private Long fundId;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "group_id", nullable = false)
    private Group group;

    @Column(name = "contributor_name", nullable = false, length = 100)
    private String contributorName;

    @Column(name = "cash_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal cashAmount;

    @Column(name = "item_description", length = 200)
    private String itemDescription;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "added_by_user_id", nullable = false)
    private User addedBy;

    @Column(name = "fund_date", nullable = false, updatable = false)
    private LocalDateTime fundDate;

    @Column(name = "settlement_id")
    private Long settlementId;

    @Column(name = "edited", nullable = false)
    private boolean edited = false;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "updated_by_user_id")
    private Long updatedByUserId;

    @PrePersist
    protected void onCreate() {
        this.fundDate = LocalDateTime.now();
        if (this.cashAmount == null) {
            this.cashAmount = BigDecimal.ZERO;
        }
    }

    public GroupFund() {
    }

    public GroupFund(Long fundId, Group group, String contributorName, BigDecimal cashAmount,
                     String itemDescription, User addedBy, LocalDateTime fundDate) {
        this.fundId = fundId;
        this.group = group;
        this.contributorName = contributorName;
        this.cashAmount = cashAmount;
        this.itemDescription = itemDescription;
        this.addedBy = addedBy;
        this.fundDate = fundDate;
    }

    public Long getFundId() { return fundId; }
    public void setFundId(Long fundId) { this.fundId = fundId; }

    public Group getGroup() { return group; }
    public void setGroup(Group group) { this.group = group; }

    public String getContributorName() { return contributorName; }
    public void setContributorName(String contributorName) { this.contributorName = contributorName; }

    public BigDecimal getCashAmount() { return cashAmount; }
    public void setCashAmount(BigDecimal cashAmount) { this.cashAmount = cashAmount; }

    public String getItemDescription() { return itemDescription; }
    public void setItemDescription(String itemDescription) { this.itemDescription = itemDescription; }

    public User getAddedBy() { return addedBy; }
    public void setAddedBy(User addedBy) { this.addedBy = addedBy; }

    public LocalDateTime getFundDate() { return fundDate; }
    public void setFundDate(LocalDateTime fundDate) { this.fundDate = fundDate; }

    public Long getSettlementId() { return settlementId; }
    public void setSettlementId(Long settlementId) { this.settlementId = settlementId; }

    public boolean isEdited() { return edited; }
    public void setEdited(boolean edited) { this.edited = edited; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

    public Long getUpdatedByUserId() { return updatedByUserId; }
    public void setUpdatedByUserId(Long updatedByUserId) { this.updatedByUserId = updatedByUserId; }
}