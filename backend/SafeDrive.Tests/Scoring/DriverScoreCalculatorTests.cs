using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.Services;

namespace SafeDrive.Tests.Scoring;

/// <summary>FR-16: distance-weighted average of the trip scores of the last 30 days.</summary>
public class DriverScoreCalculatorTests
{
    [Fact]
    public void No_trips_means_no_data()
    {
        Assert.Null(DriverScoreCalculator.Calculate([]));
    }

    [Fact]
    public void A_single_trip_is_the_score()
    {
        Assert.Equal(72m, DriverScoreCalculator.Calculate([new TripScoreSample(72, 15)]));
    }

    [Fact]
    public void Long_trips_weigh_more_than_short_ones()
    {
        // (100 x 90 + 40 x 10) / 100 = 94
        var score = DriverScoreCalculator.Calculate([new TripScoreSample(100, 90), new TripScoreSample(40, 10)]);

        Assert.Equal(94m, score);
    }

    [Fact]
    public void Trips_without_distance_fall_back_to_a_plain_average()
    {
        var score = DriverScoreCalculator.Calculate([new TripScoreSample(100, 0), new TripScoreSample(50, 0)]);

        Assert.Equal(75m, score);
    }

    [Fact]
    public void Score_is_rounded_to_two_decimals_away_from_zero()
    {
        // (80.01 + 80.00) / 2 = 80.005 -> 80.01
        var score = DriverScoreCalculator.Calculate([new TripScoreSample(80.01m, 10), new TripScoreSample(80m, 10)]);

        Assert.Equal(80.01m, score);
    }

    [Fact]
    public void Window_starts_thirty_days_back()
    {
        var now = new DateTime(2026, 12, 8, 10, 0, 0, DateTimeKind.Utc);

        Assert.Equal(new DateTime(2026, 11, 8, 10, 0, 0, DateTimeKind.Utc), DriverScoreCalculator.WindowStart(now));
    }
}
