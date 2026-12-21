package festify.dto;

import java.math.BigDecimal;

public class AddFundRequest {

    private String contributorName;
    private BigDecimal cashAmount;
    private String itemDescription;

    public AddFundRequest() {
    }

    public AddFundRequest(String contributorName, BigDecimal cashAmount, String itemDescription) {
        this.contributorName = contributorName;
        this.cashAmount = cashAmount;
        this.itemDescription = itemDescription;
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
}