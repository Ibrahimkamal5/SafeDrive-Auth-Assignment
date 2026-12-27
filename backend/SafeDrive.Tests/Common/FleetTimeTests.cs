using SafeDrive.Core.Common;

namespace SafeDrive.Tests.Common;

/// <summary>Notification texts show the fleet's local time (Jordan, UTC+3), not UTC.</summary>
public class FleetTimeTests
{
    [Fact]
    public void A_utc_time_is_written_in_Amman_time()
    {
        var text = FleetTime.Format(new DateTime(2026, 12, 29, 7, 0, 0, DateTimeKind.Utc));

        Assert.Equal("Tue 29 Dec 2026, 10:00 (Amman time)", text);
    }

    [Fact]
    public void A_time_read_without_a_kind_is_treated_as_utc()
    {
        var text = FleetTime.Format(new DateTime(2026, 12, 31, 22, 30, 0, DateTimeKind.Unspecified));

        Assert.Equal("Fri 1 Jan 2027, 01:30 (Amman time)", text);   // the date moves to the next day too
    }
}
