namespace SafeDrive.Infra.Repositories;

/// <summary>Builds ILIKE patterns for the list searches (FR-06, FR-09, FR-13).</summary>
internal static class SearchPattern
{
    /// <summary>The escape character passed to <c>EF.Functions.ILike</c> together with the pattern.</summary>
    public const string Escape = @"\";

    /// <summary>"contains" pattern: <c>%text%</c>, with %, _ and \ in the text treated as plain characters.</summary>
    public static string Contains(string text) => $"%{EscapeLike(text.Trim())}%";

    private static string EscapeLike(string value) =>
        value.Replace(@"\", @"\\").Replace("%", @"\%").Replace("_", @"\_");
}
