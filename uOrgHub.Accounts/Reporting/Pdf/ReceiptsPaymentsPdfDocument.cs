using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using uOrgHub.Accounts.DTOs.Reports;
using uOrgHub.Shared.Export.Pdf;

namespace uOrgHub.Accounts.Reporting.Pdf;

/// <summary>
/// Receipts &amp; Payments statement laid out like the physical cash book and the on-screen page
/// (<c>ReceiptsPaymentsPage.tsx</c>): A4 landscape, receipts on the left, payments on the right,
/// cash &amp; bank balances across the bottom.
/// </summary>
public static class ReceiptsPaymentsPdfDocument
{
    private static readonly List<PdfColumn<CashBankBalanceRowDto>> BalanceColumns =
    [
        new("Code", r => r.AccountCode, 1),
        new("Account", r => r.AccountName, 3),
        new("Opening", r => PdfFormat.Amount(r.Opening), 1.3f, true),
        new("Receipts", r => PdfFormat.Amount(r.Receipts), 1.3f, true),
        new("Payments", r => PdfFormat.Amount(r.Payments), 1.3f, true),
        new("Closing", r => PdfFormat.Amount(r.Closing), 1.3f, true),
    ];

    /// <param name="scoped">True when the report is filtered by cost center / project — adds the
    /// note that the cash &amp; bank balances are organisation-wide and won't tie to the totals.</param>
    public static byte[] Build(ReceiptsPaymentsReportDto report, DateTime? dateFrom, DateTime? dateTo, bool scoped = false)
    {
        return ReportPdfPage.Generate("Receipts & Payments Statement", null, dateFrom, dateTo, content =>
        {
            content.Column(column =>
            {
                column.Spacing(12);

                if (report.Receipts.Count == 0 && report.Payments.Count == 0 &&
                    report.Transfers.Count == 0 && report.Balances.Count == 0)
                {
                    column.Item().Text("No transactions in this period.").FontColor(Colors.Grey.Darken1);
                }

                // Left / right portions, side by side as in the cash book.
                column.Item().Row(row =>
                {
                    row.Spacing(14);
                    row.RelativeItem().Element(c => ComposeReceipts(c, report));
                    row.RelativeItem().Element(c => ComposePayments(c, report));
                });

                // Bottom portion.
                column.Item().Element(c => ComposeBalances(c, report));

                column.Item().Column(notes =>
                {
                    notes.Spacing(3);
                    if (scoped)
                    {
                        notes.Item().Text(
                            "Receipts and payments above are limited to the selected cost center / project. The cash & bank " +
                            "balances always show the whole organisation, so they will not tie back to the filtered totals.")
                            .FontSize(7.5f).FontColor(Colors.Grey.Darken1);
                    }
                    notes.Item().Text(
                        "Every journal entry in the period (cancelled excluded, and a corrected voucher left out together with " +
                        "its reversal — as in the Day Book), classified by its voucher — Credit voucher = " +
                        "receipt, Debit voucher = payment, Contra voucher = transfer. Manual entries with no voucher use " +
                        "cash/bank account movement.")
                        .FontSize(7.5f).FontColor(Colors.Grey.Darken1);
                });
            });
        }, landscape: true);
    }

    private static void ComposeReceipts(IContainer container, ReceiptsPaymentsReportDto report)
    {
        Panel(container, "Receipts (money in)", Colors.Green.Lighten5, Colors.Green.Darken3, body =>
        {
            body.Item().Column(section =>
            {
                section.Item().Element(SubHeading).Text("TRANSFERS BETWEEN OWN ACCOUNTS");
                if (report.Transfers.Count == 0)
                    section.Item().Element(EmptyText).Text("No transfers in this period.");
                else
                    section.Item().Element(c => ComposeTransfers(c, report));
            });

            body.Item().Column(section =>
            {
                section.Item().Element(SubHeading).Text("INCOMING TRANSACTIONS");
                if (report.Receipts.Count == 0)
                    section.Item().Element(EmptyText).Text("No receipts in this period.");
                else
                    ComposeGroups(section, report.Receipts);
            });

            body.Item().BorderTop(1).BorderColor(Colors.Grey.Lighten1).PaddingTop(5).Column(totals =>
            {
                totals.Spacing(2);
                TotalLine(totals, "Total receipts (excl. transfers)", report.TotalReceiptsExclTransfers, false);
                TotalLine(totals, "Total receipts (incl. transfers)", report.TotalReceiptsInclTransfers, true);
            });
        });
    }

    private static void ComposePayments(IContainer container, ReceiptsPaymentsReportDto report)
    {
        Panel(container, "Payments (money out)", Colors.Red.Lighten5, Colors.Red.Darken3, body =>
        {
            body.Item().Column(section =>
            {
                section.Item().Element(SubHeading).Text("EXPENSES, PAYMENTS & COSTS");
                if (report.Payments.Count == 0)
                    section.Item().Element(EmptyText).Text("No payments in this period.");
                else
                    ComposeGroups(section, report.Payments);
            });

            body.Item().BorderTop(1).BorderColor(Colors.Grey.Lighten1).PaddingTop(5).Column(totals =>
            {
                TotalLine(totals, "Total payments", report.TotalPayments, true);
            });
        });
    }

    private static void ComposeBalances(IContainer container, ReceiptsPaymentsReportDto report)
    {
        Panel(container, "Cash & bank balances", Colors.Grey.Lighten4, Colors.Grey.Darken3, body =>
        {
            if (report.Balances.Count == 0)
            {
                body.Item().Element(EmptyText).AlignCenter()
                    .Text("No accounts are flagged as \"Cash / Bank\" in the Chart of Accounts.");
                return;
            }

            var totals = new Dictionary<int, string>
            {
                [1] = "Total",
                [2] = PdfFormat.Amount(report.TotalOpening),
                [3] = PdfFormat.Amount(report.TotalPeriodReceipts),
                [4] = PdfFormat.Amount(report.TotalPeriodPayments),
                [5] = PdfFormat.Amount(report.TotalClosing),
            };
            PdfTable.Render(body.Item(), report.Balances, BalanceColumns, totals);
        });
    }

    /// <summary>Bordered portion with a tinted title bar, matching the on-screen section cards.</summary>
    private static void Panel(IContainer container, string title, Color barColor, Color titleColor, Action<ColumnDescriptor> body)
    {
        container.Border(0.75f).BorderColor(Colors.Grey.Lighten1).Column(panel =>
        {
            panel.Item().Background(barColor).BorderBottom(0.75f).BorderColor(Colors.Grey.Lighten2)
                .PaddingVertical(4).PaddingHorizontal(6)
                .Text(title).FontSize(10).Bold().FontColor(titleColor);

            panel.Item().Padding(6).Column(column =>
            {
                column.Spacing(8);
                body(column);
            });
        });
    }

    private static void ComposeTransfers(IContainer container, ReceiptsPaymentsReportDto report)
    {
        container.Border(0.5f).BorderColor(Colors.Grey.Lighten2).Table(table =>
        {
            table.ColumnsDefinition(cols =>
            {
                cols.ConstantColumn(56);
                cols.RelativeColumn();
                cols.ConstantColumn(72);
            });

            foreach (var t in report.Transfers)
            {
                table.Cell().BodyCell().Text(PdfFormat.DayFirstDate(t.EntryDate)).FontSize(7.5f).FontColor(Colors.Grey.Darken1);
                table.Cell().BodyCell().Text($"{Dash(t.FromAccount)} to {Dash(t.ToAccount)}");
                table.Cell().BodyCell().AlignRight().Text(PdfFormat.Amount(t.Amount));
            }

            table.Cell().ColumnSpan(2).Background(Colors.Grey.Lighten4).PaddingVertical(3).PaddingHorizontal(3)
                .Text("Total transfers").Bold();
            table.Cell().Background(Colors.Grey.Lighten4).PaddingVertical(3).PaddingHorizontal(3)
                .AlignRight().Text(PdfFormat.Amount(report.TotalTransfers)).Bold();
        });
    }

    /// <summary>One block per cost center: a title bar carrying the subtotal (repeated if the block
    /// runs onto the next page), then one line per counterpart account.</summary>
    private static void ComposeGroups(ColumnDescriptor parent, List<ReceiptsPaymentsGroupDto> groups)
    {
        parent.Spacing(5);
        foreach (var group in groups)
        {
            parent.Item().Border(0.5f).BorderColor(Colors.Grey.Lighten2).Table(table =>
            {
                table.ColumnsDefinition(cols =>
                {
                    cols.RelativeColumn();
                    cols.ConstantColumn(72);
                });

                table.Header(header =>
                {
                    var name = string.IsNullOrWhiteSpace(group.CostCenterCode)
                        ? group.CostCenterName
                        : $"{group.CostCenterCode} · {group.CostCenterName}";
                    header.Cell().Background(Colors.Grey.Lighten4).PaddingVertical(3).PaddingHorizontal(3)
                        .Text(name).SemiBold();
                    header.Cell().Background(Colors.Grey.Lighten4).PaddingVertical(3).PaddingHorizontal(3)
                        .AlignRight().Text(PdfFormat.Amount(group.Subtotal)).Bold();
                });

                foreach (var r in group.Rows)
                {
                    table.Cell().BodyCell().Text(text =>
                    {
                        text.Span(r.AccountCode).FontSize(7.5f).FontColor(Colors.Grey.Darken1);
                        text.Span("  " + r.AccountName);
                    });
                    table.Cell().BodyCell().AlignRight().Text(PdfFormat.Amount(r.Amount));
                }
            });
        }
    }

    private static void TotalLine(ColumnDescriptor parent, string label, decimal amount, bool emphasise)
    {
        parent.Item().Row(row =>
        {
            var labelText = row.RelativeItem().Text(label);
            var amountText = row.ConstantItem(90).AlignRight().Text(PdfFormat.Amount(amount));
            if (emphasise)
            {
                labelText.Bold();
                amountText.Bold();
            }
            else
            {
                amountText.SemiBold();
            }
        });
    }

    private static IContainer SubHeading(IContainer container) =>
        container.PaddingBottom(3).DefaultTextStyle(x => x.FontSize(7.5f).SemiBold().FontColor(Colors.Grey.Darken1));

    private static IContainer EmptyText(IContainer container) =>
        container.DefaultTextStyle(x => x.FontSize(8).FontColor(Colors.Grey.Medium));

    private static string Dash(string value) => string.IsNullOrWhiteSpace(value) ? "—" : value;
}
