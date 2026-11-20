namespace SafeDrive.Core.Exceptions;

/// <summary>409 Conflict: the request conflicts with the current state (for example a duplicate e-mail or a second trip in progress).</summary>
public sealed class ConflictException : AppException
{
    public ConflictException(string message) : base(message)
    {
    }
}
