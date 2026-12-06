namespace SafeDrive.Core.DTOs.Dashboard;

/// <summary>What is happening now, for the app shell of Admins and Safety Managers (#81, #82).</summary>
/// <param name="TripsInProgress">Trips started and not ended yet ("3 trips in progress" in the top bar).</param>
/// <param name="OpenDisputes">Events disputed by a driver and waiting for a decision (the count next to Events &amp; disputes).</param>
public sealed record DashboardActivityDto(int TripsInProgress, int OpenDisputes);
