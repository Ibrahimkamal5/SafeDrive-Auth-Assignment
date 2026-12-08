using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SafeDrive.Core.DTOs.Drivers;
using SafeDrive.Core.Entities;
using SafeDrive.Core.Enums;
using SafeDrive.Core.Services;

namespace SafeDrive.Infra.Data.Seed;

/// <summary>
/// Eight weeks of demo history (brief §4): at least 150 completed trips with driving events for the ten demo
/// drivers, some disputes in every state, coaching sessions with linked events, and a daily score history, so the
/// dashboard, the scorecards and the charts show real numbers on the first run.
/// <para>
/// The data follows the same rules as the API: trip scores use the score rules in the database (FR-15),
/// driver scores the distance-weighted 30-day average (FR-16), risk levels FR-17, and every status the workflows
/// of §5. A fixed random seed makes every teammate's database look the same.
/// </para>
/// <para>
/// It runs once per driver: a demo driver who already has a trip that started more than three days ago is
/// considered seeded and is left as they are (trips from the simulator or the tests are recent, so they do not
/// count).
/// </para>
/// </summary>
internal static class DemoHistory
{
    private const int Days = 56;            // 8 weeks, the span of the weekly charts (FR-26, FR-27)
    private const int RandomSeed = 2026;

    /// <summary>Amman, where the demo routes start.</summary>
    private const double BaseLatitude = 31.9539;
    private const double BaseLongitude = 35.9106;

    public static async Task SeedAsync(AppDbContext db, ILogger logger, CancellationToken cancellationToken)
    {
        var profiles = DemoAccounts.All
            .Where(a => a.Profile is not null)
            .ToDictionary(a => a.Email, a => a.Profile!.Value, StringComparer.OrdinalIgnoreCase);

        var emails = profiles.Keys.ToList();
        var drivers = await db.Users
            .Where(u => emails.Contains(u.Email))
            .OrderBy(u => u.Id)
            .ToListAsync(cancellationToken);

        var managers = await db.Users
            .Where(u => u.Email == DemoAccounts.Manager1Email || u.Email == DemoAccounts.Manager2Email)
            .OrderBy(u => u.Id)
            .Select(u => u.Id)
            .ToListAsync(cancellationToken);

        var vehicles = await db.Vehicles.OrderBy(v => v.Id).Select(v => v.Id).ToListAsync(cancellationToken);

        if (drivers.Count == 0 || managers.Count == 0 || vehicles.Count == 0)
        {
            return;
        }

        // A driver who already has older trips (seeded before, or driven by hand) keeps them and gets nothing new.
        var driverIds = drivers.Select(d => d.Id).ToList();
        var seededBefore = DateTime.UtcNow.AddDays(-3);
        var withHistory = await db.Trips
            .Where(t => driverIds.Contains(t.DriverId) && t.StartedAt < seededBefore)
            .Select(t => t.DriverId)
            .Distinct()
            .ToListAsync(cancellationToken);

        drivers = drivers.Where(d => !withHistory.Contains(d.Id)).ToList();
        if (drivers.Count == 0)
        {
            return;
        }

        var penalties = await db.ScoreRules
            .ToDictionaryAsync(r => r.EventType, r => r.IsActive ? r.PenaltyPoints : 0, cancellationToken);

        var random = new Random(RandomSeed);
        var now = DateTime.UtcNow;
        var trips = new List<Trip>();

        foreach (var driver in drivers)
        {
            var profile = profiles[driver.Email];
            trips.AddRange(BuildTrips(driver.Id, profile, vehicles, now, random));
        }

        var events = trips.SelectMany(t => t.Events).ToList();
        ReviewOldEvents(events, managers, now, random);
        AddDisputes(trips, managers, now, random);

        foreach (var trip in trips)
        {
            trip.Score = Score(trip.Events, penalties);
        }

        db.Trips.AddRange(trips);
        db.CoachingSessions.AddRange(BuildCoachingSessions(drivers, profiles, trips, managers, now, random));
        await db.SaveChangesAsync(cancellationToken);

        AddScoreHistory(db, drivers, trips, now);
        await db.SaveChangesAsync(cancellationToken);

        logger.LogInformation(
            "Demo history: {Trips} trips, {Events} events and score history for {Drivers} drivers created.",
            trips.Count, events.Count, drivers.Count);
    }

    // ------------------------------------------------------------------ trips and events

    private static IEnumerable<Trip> BuildTrips(int driverId, DrivingProfile profile, IReadOnlyList<int> vehicles, DateTime now, Random random)
    {
        // 15 to 20 working days out of the last 56, at most one trip a day, none today (so no trip is in progress).
        var dayCount = random.Next(15, 21);
        var days = Enumerable.Range(1, Days - 1).OrderBy(_ => random.Next()).Take(dayCount).OrderByDescending(d => d);
        var vehicleId = vehicles[random.Next(vehicles.Count)];

        foreach (var daysAgo in days)
        {
            // A driver usually keeps the same vehicle; now and then they take another one.
            if (random.NextDouble() < 0.2)
            {
                vehicleId = vehicles[random.Next(vehicles.Count)];
            }

            var startedAt = now.Date.AddDays(-daysAgo).AddHours(random.Next(6, 18)).AddMinutes(random.Next(0, 60));
            var duration = TimeSpan.FromMinutes(random.Next(20, 121));
            var distanceKm = Math.Round((decimal)(duration.TotalHours * random.Next(30, 70)), 2);

            var trip = new Trip
            {
                DriverId = driverId,
                VehicleId = vehicleId,
                StartedAt = DateTime.SpecifyKind(startedAt, DateTimeKind.Utc),
                EndedAt = DateTime.SpecifyKind(startedAt + duration, DateTimeKind.Utc),
                DistanceKm = distanceKm,
                Status = TripStatus.Completed
            };

            foreach (var drivingEvent in BuildEvents(trip, duration, profile, random))
            {
                trip.Events.Add(drivingEvent);
            }

            yield return trip;
        }
    }

    private static IEnumerable<DrivingEvent> BuildEvents(Trip trip, TimeSpan duration, DrivingProfile profile, Random random)
    {
        var count = profile switch
        {
            DrivingProfile.Careful => random.Next(0, 3),
            DrivingProfile.Average => random.Next(1, 5),
            _ => random.Next(2, 6)
        };

        // The route heads off in one direction from Amman; events are spread along it, in time order.
        var heading = random.NextDouble() * 2 * Math.PI;
        var offsets = Enumerable.Range(0, count).Select(_ => random.NextDouble()).OrderBy(x => x).ToList();

        foreach (var offset in offsets)
        {
            var type = PickType(profile, random);
            var severity = PickSeverity(profile, random);
            var reachKm = offset * (double)trip.DistanceKm!.Value * 0.6;

            yield return new DrivingEvent
            {
                Type = type,
                Severity = severity,
                SpeedKmh = type == DrivingEventType.Speeding ? random.Next(95, 141) : random.Next(25, 91),
                Latitude = Math.Round((decimal)(BaseLatitude + reachKm / 111.0 * Math.Sin(heading)), 6),
                Longitude = Math.Round((decimal)(BaseLongitude + reachKm / 94.0 * Math.Cos(heading)), 6),
                OccurredAt = trip.StartedAt + TimeSpan.FromTicks((long)(duration.Ticks * offset)),
                ReviewStatus = ReviewStatus.New
            };
        }
    }

    private static DrivingEventType PickType(DrivingProfile profile, Random random)
    {
        // Risky drivers speed and use the phone more often; everybody brakes and turns hard now and then.
        var roll = random.NextDouble();
        return profile == DrivingProfile.Risky
            ? roll switch
            {
                < 0.30 => DrivingEventType.Speeding,
                < 0.50 => DrivingEventType.PhoneUse,
                < 0.70 => DrivingEventType.HarshBraking,
                < 0.85 => DrivingEventType.HarshAcceleration,
                _ => DrivingEventType.SharpTurn
            }
            : roll switch
            {
                < 0.25 => DrivingEventType.HarshBraking,
                < 0.45 => DrivingEventType.SharpTurn,
                < 0.65 => DrivingEventType.HarshAcceleration,
                < 0.90 => DrivingEventType.Speeding,
                _ => DrivingEventType.PhoneUse
            };
    }

    private static Severity PickSeverity(DrivingProfile profile, Random random)
    {
        var roll = random.NextDouble();
        var (low, medium) = profile switch
        {
            DrivingProfile.Careful => (0.75, 0.97),
            DrivingProfile.Average => (0.50, 0.90),
            _ => (0.40, 0.80)
        };
        return roll < low ? Severity.Low : roll < medium ? Severity.Medium : Severity.High;
    }

    /// <summary>FR-15: max(0, 100 - penalty points x severity) over the events that are not Dismissed.</summary>
    private static decimal Score(IEnumerable<DrivingEvent> events, IReadOnlyDictionary<DrivingEventType, int> penalties) =>
        Math.Max(0, ScoringService.PerfectScore - events
            .Where(e => e.ReviewStatus != ReviewStatus.Dismissed)
            .Sum(e => penalties.GetValueOrDefault(e.Type) * (int)e.Severity));

    // ------------------------------------------------------------------ reviews and disputes (§5.1)

    /// <summary>Safety managers have looked at a part of the older events (New → Reviewed).</summary>
    private static void ReviewOldEvents(IEnumerable<DrivingEvent> events, IReadOnlyList<int> managers, DateTime now, Random random)
    {
        foreach (var drivingEvent in events.Where(e => e.OccurredAt < now.AddDays(-10)))
        {
            if (random.NextDouble() < 0.4)
            {
                drivingEvent.ReviewStatus = ReviewStatus.Reviewed;
                drivingEvent.ReviewedById = managers[random.Next(managers.Count)];
                drivingEvent.ReviewedAt = drivingEvent.OccurredAt.AddDays(random.Next(1, 4));
            }
        }
    }

    private static readonly string[] DisputeReasons =
    [
        "A car cut in front of me and I had to brake to avoid it.",
        "The GPS jumped; I was driving at the speed limit on that road.",
        "I was parked when this was recorded; the phone was used by a passenger.",
        "The road has a sharp bend there and I drove it slowly.",
        "The speed limit on this section was raised to 100 km/h last month."
    ];

    /// <summary>
    /// A few disputes in every state (§5.1): decided ones on older events, open ones within the 7-day window
    /// (FR-20). Dismissed disputes carry the required note and are left out of the trip score (FR-21).
    /// </summary>
    private static void AddDisputes(IReadOnlyList<Trip> trips, IReadOnlyList<int> managers, DateTime now, Random random)
    {
        var older = trips.Where(t => t.StartedAt < now.AddDays(-8)).SelectMany(t => t.Events)
            .Where(e => e.ReviewStatus == ReviewStatus.New).OrderBy(_ => random.Next()).Take(10).ToList();
        var recent = trips.Where(t => t.StartedAt >= now.AddDays(-6)).SelectMany(t => t.Events)
            .Where(e => e.ReviewStatus == ReviewStatus.New).OrderBy(_ => random.Next()).Take(4).ToList();

        for (var i = 0; i < older.Count; i++)
        {
            var drivingEvent = older[i];
            drivingEvent.DisputeReason = DisputeReasons[i % DisputeReasons.Length];
            drivingEvent.DisputedAt = drivingEvent.OccurredAt.AddHours(random.Next(2, 72));
            drivingEvent.ReviewedById = managers[i % managers.Count];
            drivingEvent.ReviewedAt = drivingEvent.DisputedAt.Value.AddHours(random.Next(4, 48));

            if (i % 2 == 0)
            {
                drivingEvent.ReviewStatus = ReviewStatus.Dismissed;
                drivingEvent.ReviewNote = "Checked the GPS log and the camera: the reading was wrong, so the event is removed.";
            }
            else
            {
                drivingEvent.ReviewStatus = ReviewStatus.Accepted;
                drivingEvent.ReviewNote = "The data confirms the event; it stays in the score.";
            }
        }

        for (var i = 0; i < recent.Count; i++)
        {
            var drivingEvent = recent[i];
            drivingEvent.ReviewStatus = ReviewStatus.Disputed;
            drivingEvent.DisputeReason = DisputeReasons[(i + 2) % DisputeReasons.Length];
            drivingEvent.DisputedAt = Min(drivingEvent.OccurredAt.AddHours(random.Next(1, 24)), now.AddMinutes(-30));
        }
    }

    // ------------------------------------------------------------------ coaching (§5.2)

    private static readonly string[] Topics =
    [
        "Keeping a safe following distance",
        "Speed control on highways",
        "Phone-free driving",
        "Smooth acceleration and braking",
        "Taking bends safely"
    ];

    /// <summary>
    /// Coaching for the risky and average drivers (FR-22, FR-23): a completed session with notes, a missed one,
    /// and an upcoming one, each linked to some of that driver's own events.
    /// </summary>
    private static IEnumerable<CoachingSession> BuildCoachingSessions(
        IReadOnlyList<User> drivers,
        IReadOnlyDictionary<string, DrivingProfile> profiles,
        IReadOnlyList<Trip> trips,
        IReadOnlyList<int> managers,
        DateTime now,
        Random random)
    {
        var topic = 0;
        foreach (var driver in drivers.Where(d => profiles[d.Email] != DrivingProfile.Careful))
        {
            var driverEvents = trips.Where(t => t.DriverId == driver.Id).SelectMany(t => t.Events)
                .OrderBy(e => e.OccurredAt).ToList();
            if (driverEvents.Count == 0)
            {
                continue;
            }

            var risky = profiles[driver.Email] == DrivingProfile.Risky;
            var plans = risky
                ? new[] { (-20, CoachingSessionStatus.Completed), (-6, CoachingSessionStatus.Missed), (3, CoachingSessionStatus.Scheduled) }
                : new[] { (-12, CoachingSessionStatus.Completed), (5, CoachingSessionStatus.Scheduled) };

            foreach (var (days, status) in plans)
            {
                var scheduledAt = DateTime.SpecifyKind(now.Date.AddDays(days).AddHours(random.Next(8, 15)), DateTimeKind.Utc);
                var before = driverEvents.Where(e => e.OccurredAt < scheduledAt).ToList();
                var linked = (before.Count > 0 ? before : driverEvents).TakeLast(random.Next(1, 4)).ToList();

                var session = new CoachingSession
                {
                    DriverId = driver.Id,
                    ManagerId = managers[topic % managers.Count],
                    ScheduledAt = scheduledAt,
                    Topic = Topics[topic % Topics.Length],
                    Status = status,
                    Notes = status == CoachingSessionStatus.Completed
                        ? "Went through the linked events together; agreed on a plan and a follow-up in four weeks."
                        : null,
                    CreatedAt = Min(scheduledAt.AddDays(-4), now.AddDays(-1))
                };

                foreach (var drivingEvent in linked)
                {
                    session.Events.Add(drivingEvent);
                }

                topic++;
                yield return session;
            }
        }
    }

    // ------------------------------------------------------------------ scores (FR-16 to FR-18)

    /// <summary>
    /// One history row per driver per day, from the trips that had ended in the 30 days before that day ended,
    /// exactly as the nightly job would have saved them; then each driver's current score and risk level.
    /// </summary>
    private static void AddScoreHistory(AppDbContext db, IReadOnlyList<User> drivers, IReadOnlyList<Trip> trips, DateTime now)
    {
        var today = DateOnly.FromDateTime(now);
        var driverIds = drivers.Select(d => d.Id).ToList();
        var existing = db.DriverScoreHistory
            .Where(h => driverIds.Contains(h.DriverId))
            .Select(h => new { h.DriverId, h.Date })
            .AsEnumerable()
            .Select(h => (h.DriverId, h.Date))
            .ToHashSet();

        foreach (var driver in drivers)
        {
            var driverTrips = trips.Where(t => t.DriverId == driver.Id).ToList();

            for (var daysAgo = Days - 1; daysAgo >= 0; daysAgo--)
            {
                var date = today.AddDays(-daysAgo);
                var dayEnd = daysAgo == 0 ? now : DateTime.SpecifyKind(date.ToDateTime(TimeOnly.MaxValue), DateTimeKind.Utc);
                var score = ScoreAt(driverTrips, dayEnd);

                if (score is not null && !existing.Contains((driver.Id, date)))
                {
                    db.DriverScoreHistory.Add(new DriverScoreHistory { DriverId = driver.Id, Date = date, Score = score.Value });
                }
            }

            // Set together: the database rejects a score without a risk level (and the other way round).
            driver.CurrentScore = ScoreAt(driverTrips, now);
            driver.RiskLevel = RiskLevelClassifier.Classify(driver.CurrentScore);
        }
    }

    private static decimal? ScoreAt(IEnumerable<Trip> trips, DateTime moment)
    {
        var since = DriverScoreCalculator.WindowStart(moment);
        return DriverScoreCalculator.Calculate(trips
            .Where(t => t.EndedAt >= since && t.EndedAt <= moment)
            .Select(t => new TripScoreSample(t.Score!.Value, t.DistanceKm!.Value)));
    }

    private static DateTime Min(DateTime a, DateTime b) => a < b ? a : b;
}
