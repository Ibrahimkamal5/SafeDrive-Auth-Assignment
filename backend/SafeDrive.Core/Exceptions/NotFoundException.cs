namespace SafeDrive.Core.Exceptions;

/// <summary>404 Not Found: the requested resource does not exist.</summary>
public sealed class NotFoundException : AppException
{
    public NotFoundException(string message) : base(message)
    {
    }
}
