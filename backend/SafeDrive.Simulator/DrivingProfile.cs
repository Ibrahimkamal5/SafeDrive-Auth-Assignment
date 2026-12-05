namespace SafeDrive.Simulator;

/// <summary>
/// How a driver behaves (brief §6.1): a safe driver causes few, mostly Low events; a risky driver causes many,
/// often Medium or High. The numbers are weights: a weight of 30 is three times as likely as a weight of 10.
/// </summary>
public sealed record DrivingProfile(
    string Name,
    int DefaultEvents,
    double MinDelaySeconds,
    double MaxDelaySeconds,
    double MinSpeedKmh,
    double MaxSpeedKmh,
    IReadOnlyList<(string Type, int Weight)> Types,
    IReadOnlyList<(string Severity, int Weight)> Severities)
{
    public static readonly DrivingProfile Safe = new(
        Name: "safe",
        DefaultEvents: 5,
        MinDelaySeconds: 8,
        MaxDelaySeconds: 12,
        MinSpeedKmh: 30,
        MaxSpeedKmh: 85,
        Types: [("HarshBraking", 35), ("SharpTurn", 30), ("HarshAcceleration", 20), ("Speeding", 10), ("PhoneUse", 5)],
        Severities: [("Low", 75), ("Medium", 22), ("High", 3)]);

    public static readonly DrivingProfile Risky = new(
        Name: "risky",
        DefaultEvents: 15,
        MinDelaySeconds: 2,
        MaxDelaySeconds: 4,
        MinSpeedKmh: 50,
        MaxSpeedKmh: 140,
        Types: [("Speeding", 35), ("HarshBraking", 20), ("PhoneUse", 15), ("HarshAcceleration", 15), ("SharpTurn", 15)],
        Severities: [("Low", 25), ("Medium", 40), ("High", 35)]);

    /// <summary>Picks one value; values with a bigger weight come up more often.</summary>
    public static string Pick(IReadOnlyList<(string Value, int Weight)> choices, Random random)
    {
        var roll = random.Next(choices.Sum(c => c.Weight));
        foreach (var (value, weight) in choices)
        {
            if (roll < weight)
                return value;
            roll -= weight;
        }

        return choices[^1].Value;
    }
}
