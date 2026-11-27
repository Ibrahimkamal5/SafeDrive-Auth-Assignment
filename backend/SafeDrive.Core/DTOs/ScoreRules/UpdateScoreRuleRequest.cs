using System.ComponentModel.DataAnnotations;

namespace SafeDrive.Core.DTOs.ScoreRules;

/// <summary>Body of <c>PUT /api/score-rules/{id}</c>. Both values are required (full update).</summary>
public sealed class UpdateScoreRuleRequest
{
    public const int MaxPenaltyPoints = 100;

    /// <summary>Points taken from a trip score for one event of this type at Low severity (0 - 100).</summary>
    [Required]
    [Range(0, MaxPenaltyPoints, ErrorMessage = "PenaltyPoints must be between 0 and 100.")]
    public int? PenaltyPoints { get; set; }

    /// <summary>false = events of this type no longer reduce the score.</summary>
    [Required]
    public bool? IsActive { get; set; }
}
