using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using SafeDrive.Core.DTOs.Reports;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Interfaces.External;

namespace SafeDrive.Infra.External.Reports;

/// <summary>Scorecard export as a PDF table, built with QuestPDF (brief FR-28).</summary>
public sealed class PdfScorecardWriter : IScorecardReportWriter
{
    static PdfScorecardWriter()
    {
        // Free Community licence: SafeDrive is a non-commercial training project.
        QuestPDF.Settings.License = LicenseType.Community;
    }

    public string Format => "pdf";

    public string ContentType => "application/pdf";

    public byte[] Write(ScorecardReport report)
    {
        var eventTypes = Enum.GetValues<DrivingEventType>();

        return Document.Create(container => container.Page(page =>
        {
            page.Size(PageSizes.A4.Landscape());
            page.Margin(28);
            page.DefaultTextStyle(t => t.FontSize(9));

            page.Header().Column(col =>
            {
                col.Item().Text("SafeDrive driver scorecards").FontSize(16).SemiBold().FontColor(Colors.Blue.Darken3);
                col.Item().Text($"Period {report.From:yyyy-MM-dd} to {report.To:yyyy-MM-dd} (UTC)  ·  generated {report.GeneratedAtUtc:yyyy-MM-dd HH:mm} UTC")
                    .FontColor(Colors.Grey.Darken1);
                col.Item().PaddingBottom(8);
            });

            page.Content().Table(table =>
            {
                table.ColumnsDefinition(columns =>
                {
                    columns.RelativeColumn(3);   // driver
                    columns.RelativeColumn(1);   // trips
                    columns.RelativeColumn(1.4f); // distance
                    columns.RelativeColumn(1.2f); // score
                    columns.RelativeColumn(1.3f); // risk
                    foreach (var _ in eventTypes) columns.RelativeColumn(1.2f);
                    columns.RelativeColumn(1.2f); // coaching
                });

                table.Header(header =>
                {
                    void Head(string text) => header.Cell().Background(Colors.Blue.Darken3).Padding(4)
                        .Text(text).FontColor(Colors.White).SemiBold();

                    Head("Driver"); Head("Trips"); Head("Distance (km)"); Head("Score"); Head("Risk");
                    foreach (var type in eventTypes) Head(ExcelScorecardWriter.Label(type));
                    Head("Coaching");
                });

                var odd = false;
                foreach (var d in report.Drivers)
                {
                    var background = (odd = !odd) ? Colors.White : Colors.Grey.Lighten4;
                    IContainer Cell() => table.Cell().Background(background).BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(4);

                    Cell().Column(c =>
                    {
                        c.Item().Text(d.FullName).SemiBold();
                        c.Item().Text(d.Email).FontSize(7).FontColor(Colors.Grey.Darken1);
                    });
                    Cell().AlignRight().Text(d.Trips.ToString());
                    Cell().AlignRight().Text(d.DistanceKm.ToString("#,##0.0"));
                    Cell().AlignRight().Text(d.Score?.ToString("0.00") ?? "No data");
                    Cell().Text(d.RiskLevel).FontColor(RiskColour(d.RiskLevel));
                    foreach (var type in eventTypes) Cell().AlignRight().Text(d.EventsByType.GetValueOrDefault(type).ToString());
                    Cell().AlignRight().Text(d.CoachingSessions.ToString());
                }

                if (report.Drivers.Count == 0)
                {
                    table.Cell().ColumnSpan((uint)(6 + eventTypes.Length)).Padding(8).Text("No drivers in this report.");
                }
            });

            page.Footer().AlignRight().Text(t =>
            {
                t.Span("Page ");
                t.CurrentPageNumber();
                t.Span(" of ");
                t.TotalPages();
            });
        })).GeneratePdf();
    }

    private static string RiskColour(string risk) => risk switch
    {
        "High" => "#C62828",
        "Medium" => "#EF6C00",
        "Low" => "#2E7D32",
        _ => "#616161"
    };
}
