namespace SafeDrive.Simulator;

/// <summary>
/// A made-up drive around Amman: every step moves the vehicle a few hundred metres in a slowly turning direction,
/// so the map markers form a believable path. It also adds up the distance for ending the trip.
/// </summary>
public sealed class Route
{
    private const double EarthRadiusKm = 6371;

    private readonly Random _random;
    private double _headingDegrees;

    public Route(Random random, double startLatitude = 31.9539, double startLongitude = 35.9106)
    {
        _random = random;
        Latitude = startLatitude;
        Longitude = startLongitude;
        _headingDegrees = random.NextDouble() * 360;
    }

    public double Latitude { get; private set; }
    public double Longitude { get; private set; }
    public double DistanceKm { get; private set; }

    /// <summary>Drives on for 0.3 - 1.5 km, turning up to 40 degrees left or right.</summary>
    public void Advance()
    {
        _headingDegrees = (_headingDegrees + (_random.NextDouble() * 80 - 40) + 360) % 360;
        var stepKm = 0.3 + _random.NextDouble() * 1.2;

        // Small steps on a sphere: one degree of latitude is about 111 km; a degree of longitude shrinks with cos(latitude).
        var heading = _headingDegrees * Math.PI / 180;
        var deltaLatitude = stepKm * Math.Cos(heading) / (EarthRadiusKm * Math.PI / 180);
        var deltaLongitude = stepKm * Math.Sin(heading) / (EarthRadiusKm * Math.PI / 180 * Math.Cos(Latitude * Math.PI / 180));

        Latitude += deltaLatitude;
        Longitude += deltaLongitude;
        DistanceKm += stepKm;
    }
}
