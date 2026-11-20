namespace SafeDrive.Core.Interfaces.External;

/// <summary>One-way password hashing. Plain passwords are never stored or logged.</summary>
public interface IPasswordHasher
{
    string Hash(string password);

    bool Verify(string passwordHash, string password);
}
