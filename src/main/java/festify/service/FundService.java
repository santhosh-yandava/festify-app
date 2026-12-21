package festify.service;

import festify.dto.AddFundRequest;
import festify.dto.FundResponse;
import festify.dto.UpdateFundRequest;

import java.math.BigDecimal;
import java.util.List;

public interface FundService {
    FundResponse addFund(Long groupId, AddFundRequest request, String userEmail);
    FundResponse updateFund(Long groupId, Long fundId, UpdateFundRequest request, String userEmail);
    void deleteFund(Long groupId, Long fundId, String userEmail);
    List<FundResponse> getGroupFunds(Long groupId, String keyword, String userEmail);
    BigDecimal getTotalFunds(Long groupId, String userEmail);
}