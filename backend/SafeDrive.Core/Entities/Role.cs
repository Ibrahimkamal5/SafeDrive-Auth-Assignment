namespace SafeDrive.Core.Entities;

/// <summary>Admin, SafetyManager or Driver. Seeded on startup; never created by the API.</summary>
public class Role
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public ICollection<User> Users { get; set; } = new List<User>();
}
