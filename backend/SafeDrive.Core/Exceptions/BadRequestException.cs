namespace SafeDrive.Core.Exceptions;

/// <summary>400 Bad Request: the request breaks a business rule (for example a status transition that is not allowed).</summary>
public sealed class BadRequestException : AppException
{
    public BadRequestException(string message) : base(message)
    {
    }
}
