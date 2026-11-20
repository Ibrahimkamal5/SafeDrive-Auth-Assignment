namespace SafeDrive.Core.Exceptions;

/// <summary>401 Unauthorized: missing or wrong credentials.</summary>
public sealed class UnauthorizedException : AppException
{
    public UnauthorizedException(string message) : base(message)
    {
    }
}
