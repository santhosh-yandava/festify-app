package festify.impl;

import com.lowagie.text.Chunk;
import com.lowagie.text.Document;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import festify.dto.AdminTrackingResponse;
import festify.entity.Group;
import festify.entity.GroupExpense;
import festify.entity.GroupFund;
import festify.service.PdfReportService;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
public class PdfReportServiceImpl implements PdfReportService {

    private static final Color PRIMARY = new Color(59, 40, 109);
    private static final Color SOFT_BG = new Color(243, 240, 255);

    @Override
    public byte[] generateGroupReportPdf(
            Group group,
            List<AdminTrackingResponse> adminSummaries,
            List<GroupFund> funds,
            List<GroupExpense> expenses
    ) {
        // <-- IKKADA ADD CHEYYALI
        if (group == null) {
            throw new IllegalArgumentException("Group cannot be null");
        }
        List<AdminTrackingResponse> safeAdmins = adminSummaries != null ? adminSummaries : List.of();
        List<GroupFund> safeFunds = funds != null ? funds : List.of();
        List<GroupExpense> safeExpenses = expenses != null ? expenses : List.of();

        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document document = new Document(PageSize.A4, 36, 36, 36, 36);
            PdfWriter.getInstance(document, out);
            document.open();

            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 18, PRIMARY);
            Font subFont = FontFactory.getFont(FontFactory.HELVETICA, 10, Color.DARK_GRAY);
            Font sectionFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 13, PRIMARY);
            Font headerFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, Color.WHITE);
            Font cellFont = FontFactory.getFont(FontFactory.HELVETICA, 10, Color.BLACK);

            String groupName = group.getGroupName() != null
                    ? group.getGroupName()
                    : "Group #" + group.getGroupId();

            document.add(new Paragraph("Festify - Monthly Expense & Contribution Report", titleFont));
            document.add(new Paragraph(
                    "Group: " + groupName + "   |   Generated: " +
                            LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")),
                    subFont
            ));
            document.add(Chunk.NEWLINE);

            BigDecimal totalContrib = safeFunds.stream()
                    .map(f -> f.getCashAmount() != null ? f.getCashAmount() : BigDecimal.ZERO)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal totalExp = safeExpenses.stream()
                    .map(e -> e.getAmount() != null ? e.getAmount() : BigDecimal.ZERO)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal remaining = totalContrib.subtract(totalExp);

            document.add(new Paragraph("Summary Totals", sectionFont));
            document.add(new Paragraph("Total Contributions: Rs. " + totalContrib, cellFont));
            document.add(new Paragraph("Total Expenses: Rs. " + totalExp, cellFont));
            document.add(new Paragraph("Remaining Balance: Rs. " + remaining, cellFont));
            document.add(Chunk.NEWLINE);

            document.add(new Paragraph("Admin Tracking Summary", sectionFont));
            PdfPTable adminTable = new PdfPTable(4);
            adminTable.setWidthPercentage(100);
            adminTable.setSpacingBefore(6f);
            addHeaderRow(adminTable, headerFont, "Admin", "Collect", "Expense", "Remain");
            for (AdminTrackingResponse a : safeAdmins) {
                addCell(adminTable, cellFont, safe(a.getUsername()));
                addCell(adminTable, cellFont, "Rs. " + nz(a.getTotalContribution()));
                addCell(adminTable, cellFont, "Rs. " + nz(a.getTotalExpenses()));
                addCell(adminTable, cellFont, "Rs. " + nz(a.getRemainingBalance()));
            }
            document.add(adminTable);
            document.add(Chunk.NEWLINE);

            document.add(new Paragraph("Contributions Collected", sectionFont));
            PdfPTable fundTable = new PdfPTable(4);
            fundTable.setWidthPercentage(100);
            fundTable.setSpacingBefore(6f);
            addHeaderRow(fundTable, headerFont, "Contributor", "Cash", "Item", "Date");
            for (GroupFund f : safeFunds) {
                addCell(fundTable, cellFont, safe(f.getContributorName()));
                addCell(fundTable, cellFont, "Rs. " + nz(f.getCashAmount()));
                addCell(fundTable, cellFont, safe(f.getItemDescription()));
                addCell(fundTable, cellFont, f.getFundDate() != null ? f.getFundDate().toLocalDate().toString() : "-");
            }
            document.add(fundTable);
            document.add(Chunk.NEWLINE);

            document.add(new Paragraph("Expenses Added", sectionFont));
            PdfPTable expTable = new PdfPTable(3);
            expTable.setWidthPercentage(100);
            expTable.setSpacingBefore(6f);
            addHeaderRow(expTable, headerFont, "Item", "Amount", "Date");
            for (GroupExpense e : safeExpenses) {
                addCell(expTable, cellFont, safe(e.getItemName()));
                addCell(expTable, cellFont, "Rs. " + nz(e.getAmount()));
                addCell(expTable, cellFont, e.getExpenseDate() != null ? e.getExpenseDate().toString() : "-");
            }
            document.add(expTable);

            document.close();
            return out.toByteArray();
        } catch (Exception ex) {
            ex.printStackTrace(); // Console lo exact error print avuthundi
            throw new RuntimeException("Failed to generate PDF report", ex);
        }
    }

    private void addHeaderRow(PdfPTable table, Font font, String... headers) {
        for (String h : headers) {
            PdfPCell cell = new PdfPCell(new Phrase(h, font));
            cell.setBackgroundColor(PRIMARY);
            cell.setPadding(6f);
            table.addCell(cell);
        }
    }

    private void addCell(PdfPTable table, Font font, String text) {
        PdfPCell cell = new PdfPCell(new Phrase(text, font));
        cell.setBackgroundColor(SOFT_BG);
        cell.setPadding(5f);
        table.addCell(cell);
    }

    private String safe(String s) {
        return s != null ? s : "-";
    }

    private BigDecimal nz(BigDecimal v) {
        return v != null ? v : BigDecimal.ZERO;
    }
}