namespace SafeDrive.Core.Entities;

/// <summary>A badge drivers can earn (brief §10.1, extra feature). The three badges are seed data.</summary>
public class Badge
{
    /// <summary>Fixed ids (see <see cref="Common.BadgeIds"/>): the award rules refer to them.</summary>
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Description { get; set; } = string.Empty;

    /// <summary>Icon key for the client: smooth, clean or improved.</summary>
    public string Icon { get; set; } = string.Empty;

    public ICollection<DriverBadge> Awards { get; set; } = new List<DriverBadge>();
}

/// <summary>
/// One badge earned by one driver. A badge can be earned again in a later period (another clean month), so a
/// driver can hold the same badge more than once, but never twice at the same moment.
/// </summary>
public class DriverBadge
{
    public int Id { get; set; }

    public int DriverId { get; set; }
    public User Driver { get; set; } = null!;

    public int BadgeId { get; set; }
    public Badge Badge { get; set; } = null!;

    public DateTime EarnedAt { get; set; } = DateTime.UtcNow;
}
