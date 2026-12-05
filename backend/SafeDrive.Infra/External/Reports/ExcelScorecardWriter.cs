using ClosedXML.Excel;
using SafeDrive.Core.DTOs.Reports;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Interfaces.External;

namespace SafeDrive.Infra.External.Reports;

/// <summary>Scorecard export as an Excel workbook, built with ClosedXML (brief FR-28).</summary>
public sealed class ExcelScorecardWriter : IScorecardReportWriter
{
    public string Format => "xlsx";

    public string ContentType => "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    public byte[] Write(ScorecardReport report)
    {
        using var workbook = new XLWorkbook();
        var sheet = workbook.Worksheets.Add("Driver scorecards");
        var eventTypes = Enum.GetValues<DrivingEventType>();

        sheet.Cell(1, 1).Value = "SafeDrive driver scorecards";
        sheet.Cell(1, 1).Style.Font.SetBold().Font.SetFontSize(14);
        sheet.Cell(2, 1).Value = $"Period: {report.From:yyyy-MM-dd} to {report.To:yyyy-MM-dd} (UTC)";
        sheet.Cell(3, 1).Value = $"Generated: {report.GeneratedAtUtc:yyyy-MM-dd HH:mm} UTC";

        string[] fixedHeaders = ["Driver", "Email", "Licence", "Trips", "Distance (km)", "Score", "Risk level", "Coaching sessions"];
        var headers = fixedHeaders.Concat(eventTypes.Select(Label)).ToArray();
        const int headerRow = 5;
        for (var c = 0; c < headers.Length; c++)
        {
            sheet.Cell(headerRow, c + 1).Value = headers[c];
        }

        var row = headerRow + 1;
        foreach (var d in report.Drivers)
        {
            sheet.Cell(row, 1).Value = d.FullName;
            sheet.Cell(row, 2).Value = d.Email;
            sheet.Cell(row, 3).Value = d.LicenceNumber ?? "";
            sheet.Cell(row, 4).Value = d.Trips;
            sheet.Cell(row, 5).Value = d.DistanceKm;
            if (d.Score is decimal score)
            {
                sheet.Cell(row, 6).Value = score;
            }
            else
            {
                sheet.Cell(row, 6).Value = "No data";
            }
            sheet.Cell(row, 7).Value = d.RiskLevel;
            sheet.Cell(row, 8).Value = d.CoachingSessions;
            for (var i = 0; i < eventTypes.Length; i++)
            {
                sheet.Cell(row, 9 + i).Value = d.EventsByType.GetValueOrDefault(eventTypes[i]);
            }
            row++;
        }

        if (report.Drivers.Count > 0)
        {
            var table = sheet.Range(headerRow, 1, row - 1, headers.Length).CreateTable("Scorecards");
            table.Theme = XLTableTheme.TableStyleMedium2;
        }
        else
        {
            sheet.Row(headerRow).Style.Font.SetBold();
            sheet.Cell(headerRow + 1, 1).Value = "No drivers in this report.";
        }
        sheet.Column(5).Style.NumberFormat.Format = "#,##0.0";
        sheet.Column(6).Style.NumberFormat.Format = "0.00";
        sheet.SheetView.FreezeRows(headerRow);
        sheet.Columns().AdjustToContents();

        using var stream = new MemoryStream();
        workbook.SaveAs(stream);
        return stream.ToArray();
    }

    internal static string Label(DrivingEventType type) => type switch
    {
        DrivingEventType.HarshBraking => "Harsh braking",
        DrivingEventType.HarshAcceleration => "Harsh acceleration",
        DrivingEventType.SharpTurn => "Sharp turn",
        DrivingEventType.PhoneUse => "Phone use",
        _ => type.ToString()
    };
}
