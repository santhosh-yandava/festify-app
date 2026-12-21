package festify.controller;

import festify.dto.AdminTrackingResponse;
import festify.entity.Group;
import festify.entity.GroupExpense;
import festify.entity.GroupFund;
import festify.repository.GroupExpenseRepository;
import festify.repository.GroupFundRepository;
import festify.repository.GroupRepository;
import festify.service.GroupService;
import festify.service.PdfReportService;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/groups/{groupId}/report")
public class ReportController {

    private final GroupRepository groupRepository;
    private final GroupFundRepository groupFundRepository;
    private final GroupExpenseRepository groupExpenseRepository;
    private final GroupService groupService;
    private final PdfReportService pdfReportService;

    public ReportController(
            GroupRepository groupRepository,
            GroupFundRepository groupFundRepository,
            GroupExpenseRepository groupExpenseRepository,
            GroupService groupService,
            PdfReportService pdfReportService) {
        this.groupRepository = groupRepository;
        this.groupFundRepository = groupFundRepository;
        this.groupExpenseRepository = groupExpenseRepository;
        this.groupService = groupService;
        this.pdfReportService = pdfReportService;
    }

    @GetMapping("/pdf")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> downloadPdf(
            @PathVariable Long groupId,
            Authentication authentication) {

        Group group = groupRepository.findById(groupId)
                .orElseThrow(() -> new IllegalArgumentException("Group not found: " + groupId));

        List<AdminTrackingResponse> admins = groupService.getAdminTracking(groupId, authentication.getName());
        List<GroupFund> funds = groupFundRepository.findByGroup_GroupIdOrderByFundDateDesc(groupId);
        List<GroupExpense> expenses = groupExpenseRepository.findByGroup_GroupIdOrderByExpenseDateDesc(groupId);

        byte[] pdfBytes = pdfReportService.generateGroupReportPdf(group, admins, funds, expenses);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(
                ContentDisposition.attachment().filename("festify-report-" + groupId + ".pdf").build()
        );
        headers.setContentLength(pdfBytes.length);

        return ResponseEntity.ok().headers(headers).body(pdfBytes);
    }
}