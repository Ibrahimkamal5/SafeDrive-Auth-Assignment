namespace SafeDrive.Core.Exceptions;

/// <summary>403 Forbidden: the user is authenticated but not allowed to do this (for example a deactivated account).</summary>
public sealed class ForbiddenException : AppException
{
    public ForbiddenException(string message) : base(message)
    {
    }
}
