package festify.service;

import festify.dto.AdminTrackingResponse;
import festify.entity.Group;
import festify.entity.GroupExpense;
import festify.entity.GroupFund;

import java.util.List;

public interface PdfReportService 
{

    byte[] generateGroupReportPdf(
            Group group,
            List<AdminTrackingResponse> adminSummaries,
            List<GroupFund> funds,
            List<GroupExpense> expenses
    );
}