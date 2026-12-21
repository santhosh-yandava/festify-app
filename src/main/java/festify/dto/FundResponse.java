package festify.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public class FundResponse {

    private Long fundId;
    private String contributorName;
    private BigDecimal cashAmount;
    private String itemDescription;
    private String addedByUsername;
    private LocalDateTime fundDate;

    public FundResponse() {
    }

    public FundResponse(Long fundId, String contributorName, BigDecimal cashAmount,
                        String itemDescription, String addedByUsername, LocalDateTime fundDate) {
        this.fundId = fundId;
        this.contributorName = contributorName;
        this.cashAmount = cashAmount;
        this.itemDescription = itemDescription;
        this.addedByUsername = addedByUsername;
        this.fundDate = fundDate;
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

    public BigDecimal getCashAmount() {
        return cashAmount;
    }

    public void setCashAmount(BigDecimal cashAmount) {
        this.cashAmount = cashAmount;
    }

    public String getItemDescription() {
        return itemDescription;
    }

    public void setItemDescription(String itemDescription) {
        this.itemDescription = itemDescription;
    }

    public String getAddedByUsername() {
        return addedByUsername;
    }

    public void setAddedByUsername(String addedByUsername) {
        this.addedByUsername = addedByUsername;
    }

    public LocalDateTime getFundDate() {
        return fundDate;
    }

    public void setFundDate(LocalDateTime fundDate) {
        this.fundDate = fundDate;
    }
}