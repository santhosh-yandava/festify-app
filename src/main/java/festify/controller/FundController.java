package festify.controller;

import festify.dto.AddFundRequest;
import festify.dto.FundResponse;
import festify.dto.MessageResponse;
import festify.dto.UpdateFundRequest;
import festify.service.FundService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/groups/{groupId}/funds")
public class FundController {

    private final FundService fundService;

    public FundController(FundService fundService) {
        this.fundService = fundService;
    }

    @PostMapping
    public ResponseEntity<FundResponse> addFund(
            @PathVariable Long groupId,
            @RequestBody AddFundRequest request,
            Authentication authentication) {
        FundResponse created = fundService.addFund(groupId, request, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PatchMapping("/{fundId}")
    public ResponseEntity<FundResponse> updateFund(
            @PathVariable Long groupId,
            @PathVariable Long fundId,
            @RequestBody UpdateFundRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(fundService.updateFund(groupId, fundId, request, authentication.getName()));
    }

    @DeleteMapping("/{fundId}")
    public ResponseEntity<MessageResponse> deleteFund(
            @PathVariable Long groupId,
            @PathVariable Long fundId,
            Authentication authentication) {
        fundService.deleteFund(groupId, fundId, authentication.getName());
        return ResponseEntity.ok(new MessageResponse("Contribution deleted"));
    }

    @GetMapping
    public ResponseEntity<List<FundResponse>> getGroupFunds(
            @PathVariable Long groupId,
            @RequestParam(required = false) String keyword,
            Authentication authentication) {
        List<FundResponse> funds = fundService.getGroupFunds(groupId, keyword, authentication.getName());
        return ResponseEntity.ok(funds);
    }

    @GetMapping("/total")
    public ResponseEntity<BigDecimal> getTotalFunds(
            @PathVariable Long groupId,
            Authentication authentication) {
        BigDecimal total = fundService.getTotalFunds(groupId, authentication.getName());
        return ResponseEntity.ok(total);
    }
}