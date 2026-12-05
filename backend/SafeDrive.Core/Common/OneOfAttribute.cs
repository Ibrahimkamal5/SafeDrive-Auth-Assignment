using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.Common;

/// <summary>
/// The value must be one of the given words, in any letter case ("desc", "DESC" and "Desc" all pass).
/// Empty is allowed: the property stays optional. Used for sortBy / sortDirection instead of a
/// <c>(?i)</c> regular expression, which the OpenAPI document would show to Swagger UI as a pattern
/// that JavaScript cannot read.
/// </summary>
[AttributeUsage(AttributeTargets.Property | AttributeTargets.Parameter)]
public sealed class OneOfAttribute : ValidationAttribute
{
    public OneOfAttribute(params string[] values)
    {
        Values = values;
    }

    public IReadOnlyList<string> Values { get; }

    public override bool IsValid(object? value) =>
        value is not string text
        || string.IsNullOrWhiteSpace(text)
        || Values.Contains(text, StringComparer.OrdinalIgnoreCase);
}
