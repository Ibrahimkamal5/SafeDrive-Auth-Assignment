using SafeDrive.Core.Common;
using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.Jobs;
using SafeDrive.Tests.Fakes;

namespace SafeDrive.Tests.Jobs;

/// <summary>
/// FR-24: Safety Managers are told when a driver becomes High risk, both by the nightly job and by the
/// recalculation queued after a trip ends or an event is dismissed.
/// </summary>
public class HighRiskNotificationTests
{
    private readonly FakeDriverScoreService _scores = new();
    private readonly FakeScheduledJobRepository _repository = new();
    private readonly RecordingNotificationService _notifications = new();
    private readonly FakeBadgeService _badges = new();

    private ScheduledJobService Service() =>
        new(_scores, _repository, new NullEmailSender(), _notifications, new RecordingAuditLogService(), _badges);

    [Fact]
    public async Task Single_driver_recalculation_notifies_managers_when_the_driver_turns_high()
    {
        _scores.Results[7] = new DriverScoreDto(7, 39m, "High", 1, BecameHighRisk: true);
        _repository.ActiveDrivers[7] = "Omar Khalil";

        var result = await Service().RecalculateDriverAsync(7);

        Assert.NotNull(result);
        var notification = Assert.Single(_notifications.RoleNotifications);
        Assert.Equal(RoleNames.SafetyManager, notification.Role);
        Assert.Equal("Driver at high risk", notification.Title);
        Assert.Equal("/drivers/7", notification.Link);
        Assert.Contains("Omar Khalil", notification.Message);
        Assert.Contains("39", notification.Message);
    }

    [Fact]
    public async Task Single_driver_recalculation_stays_silent_when_the_level_did_not_turn_high()
    {
        _scores.Results[7] = new DriverScoreDto(7, 45m, "High", 3, BecameHighRisk: false);
        _repository.ActiveDrivers[7] = "Omar Khalil";

        await Service().RecalculateDriverAsync(7);

        Assert.Empty(_notifications.RoleNotifications);
    }

    [Fact]
    public async Task A_deactivated_driver_is_not_reported()
    {
        _scores.Results[7] = new DriverScoreDto(7, 39m, "High", 1, BecameHighRisk: true);

        await Service().RecalculateDriverAsync(7);

        Assert.Empty(_notifications.RoleNotifications);
    }

    [Fact]
    public async Task A_removed_driver_ends_the_job_without_notifying()
    {
        var result = await Service().RecalculateDriverAsync(404);

        Assert.Null(result);
        Assert.Empty(_notifications.RoleNotifications);
    }

    [Fact]
    public async Task Nightly_job_reports_each_new_high_risk_driver_once()
    {
        _scores.Results[1] = new DriverScoreDto(1, 92m, "Low", 10, BecameHighRisk: false);
        _scores.Results[2] = new DriverScoreDto(2, 51.5m, "High", 8, BecameHighRisk: true);
        _scores.Results[3] = new DriverScoreDto(3, 40m, "High", 8, BecameHighRisk: false);
        _repository.ActiveDrivers[1] = "Ibrahim Kamal";
        _repository.ActiveDrivers[2] = "Mahmoud Tarawneh";
        _repository.ActiveDrivers[3] = "Fadi Qasem";

        var result = await Service().RecalculateScoresAndFlagHighRiskAsync();

        Assert.Equal(3, result.DriversRecalculated);
        Assert.Equal(1, result.DriversFlaggedHighRisk);
        Assert.Equal(2, result.NotificationsCreated);
        Assert.Equal(2, result.EmailsSent);
        Assert.Equal("/drivers/2", Assert.Single(_notifications.RoleNotifications).Link);
    }

    [Fact]
    public async Task Nightly_job_awards_badges_after_recalculating_and_reports_how_many()
    {
        _badges.Result = new SafeDrive.Core.DTOs.Badges.BadgeAwardResult(2, 1, 1);

        var result = await Service().RecalculateScoresAndFlagHighRiskAsync();

        Assert.Equal(1, _badges.Runs);
        Assert.Equal(4, result.BadgesAwarded);
    }

    [Fact]
    public async Task Recalculating_one_driver_after_a_trip_does_not_award_badges()
    {
        _scores.Results[7] = new DriverScoreDto(7, 80m, "Low", 1, BecameHighRisk: false);

        await Service().RecalculateDriverAsync(7);

        Assert.Equal(0, _badges.Runs);
    }
}
