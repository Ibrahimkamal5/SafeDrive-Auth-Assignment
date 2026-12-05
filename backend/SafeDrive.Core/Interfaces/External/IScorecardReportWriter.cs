using SafeDrive.Core.DTOs.Reports;

namespace SafeDrive.Core.Interfaces.External;

/// <summary>Turns a scorecard report into a file (FR-28). Infra provides one writer per format.</summary>
public interface IScorecardReportWriter
{
    /// <summary><c>xlsx</c> or <c>pdf</c>.</summary>
    string Format { get; }

    string ContentType { get; }

    byte[] Write(ScorecardReport report);
}
