using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace SafeDrive.Infra.Data.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Roles",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Name = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Roles", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ScoreRules",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    EventType = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    PenaltyPoints = table.Column<int>(type: "integer", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ScoreRules", x => x.Id);
                    table.CheckConstraint("CK_ScoreRules_EventType", "\"EventType\" IN ('Speeding', 'HarshBraking', 'HarshAcceleration', 'SharpTurn', 'PhoneUse')");
                    table.CheckConstraint("CK_ScoreRules_PenaltyPoints", "\"PenaltyPoints\" BETWEEN 0 AND 100");
                });

            migrationBuilder.CreateTable(
                name: "Vehicles",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    PlateNumber = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Model = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Type = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    Year = table.Column<short>(type: "smallint", nullable: false),
                    PhotoUrl = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Vehicles", x => x.Id);
                    table.CheckConstraint("CK_Vehicles_Type", "\"Type\" IN ('Van', 'Truck', 'Car')");
                    table.CheckConstraint("CK_Vehicles_Year", "\"Year\" BETWEEN 1980 AND 2100");
                });

            migrationBuilder.CreateTable(
                name: "Users",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    RoleId = table.Column<int>(type: "integer", nullable: false),
                    FullName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Email = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    PasswordHash = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    PhoneNumber = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    PhotoUrl = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    LicenceNumber = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    JoinedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CurrentScore = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: true),
                    RiskLevel = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    MustChangePassword = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Users", x => x.Id);
                    table.CheckConstraint("CK_Users_CurrentScore", "\"CurrentScore\" BETWEEN 0 AND 100");
                    table.CheckConstraint("CK_Users_RiskLevel", "\"RiskLevel\" IN ('Low', 'Medium', 'High')");
                    table.CheckConstraint("CK_Users_Score_Risk_Together", "(\"CurrentScore\" IS NULL) = (\"RiskLevel\" IS NULL)");
                    table.ForeignKey(
                        name: "FK_Users_Roles_RoleId",
                        column: x => x.RoleId,
                        principalTable: "Roles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "CoachingSessions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    DriverId = table.Column<int>(type: "integer", nullable: false),
                    ManagerId = table.Column<int>(type: "integer", nullable: false),
                    ScheduledAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    Topic = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Status = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: false),
                    Notes = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CoachingSessions", x => x.Id);
                    table.CheckConstraint("CK_CoachingSessions_CompletedNotes", "\"Status\" <> 'Completed' OR \"Notes\" IS NOT NULL");
                    table.CheckConstraint("CK_CoachingSessions_DifferentPeople", "\"DriverId\" <> \"ManagerId\"");
                    table.CheckConstraint("CK_CoachingSessions_Status", "\"Status\" IN ('Scheduled', 'Completed', 'Missed')");
                    table.ForeignKey(
                        name: "FK_CoachingSessions_Users_DriverId",
                        column: x => x.DriverId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_CoachingSessions_Users_ManagerId",
                        column: x => x.ManagerId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "DriverScoreHistory",
                columns: table => new
                {
                    DriverId = table.Column<int>(type: "integer", nullable: false),
                    Date = table.Column<DateOnly>(type: "date", nullable: false),
                    Score = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DriverScoreHistory", x => new { x.DriverId, x.Date });
                    table.CheckConstraint("CK_DriverScoreHistory_Score", "\"Score\" BETWEEN 0 AND 100");
                    table.ForeignKey(
                        name: "FK_DriverScoreHistory_Users_DriverId",
                        column: x => x.DriverId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Notifications",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UserId = table.Column<int>(type: "integer", nullable: false),
                    Title = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    Message = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                    Link = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    IsRead = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Notifications", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Notifications_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Trips",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    DriverId = table.Column<int>(type: "integer", nullable: false),
                    VehicleId = table.Column<int>(type: "integer", nullable: false),
                    StartedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    EndedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    DistanceKm = table.Column<decimal>(type: "numeric(8,2)", precision: 8, scale: 2, nullable: true),
                    Score = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: true),
                    Status = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Trips", x => x.Id);
                    table.CheckConstraint("CK_Trips_DistanceKm", "\"DistanceKm\" >= 0");
                    table.CheckConstraint("CK_Trips_EndedAfterStart", "\"EndedAt\" >= \"StartedAt\"");
                    table.CheckConstraint("CK_Trips_Score", "\"Score\" BETWEEN 0 AND 100");
                    table.CheckConstraint("CK_Trips_Status", "\"Status\" IN ('InProgress', 'Completed')");
                    table.CheckConstraint("CK_Trips_Status_Consistency", "(\"Status\" = 'InProgress' AND \"EndedAt\" IS NULL AND \"DistanceKm\" IS NULL AND \"Score\" IS NULL) OR (\"Status\" = 'Completed' AND \"EndedAt\" IS NOT NULL AND \"DistanceKm\" IS NOT NULL AND \"Score\" IS NOT NULL)");
                    table.ForeignKey(
                        name: "FK_Trips_Users_DriverId",
                        column: x => x.DriverId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Trips_Vehicles_VehicleId",
                        column: x => x.VehicleId,
                        principalTable: "Vehicles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "DrivingEvents",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    TripId = table.Column<int>(type: "integer", nullable: false),
                    Type = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    Severity = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    SpeedKmh = table.Column<decimal>(type: "numeric(5,1)", precision: 5, scale: 1, nullable: false),
                    Latitude = table.Column<decimal>(type: "numeric(9,6)", precision: 9, scale: 6, nullable: false),
                    Longitude = table.Column<decimal>(type: "numeric(9,6)", precision: 9, scale: 6, nullable: false),
                    OccurredAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ReviewStatus = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: false),
                    DisputeReason = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    DisputedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ReviewNote = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    ReviewedById = table.Column<int>(type: "integer", nullable: true),
                    ReviewedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DrivingEvents", x => x.Id);
                    table.CheckConstraint("CK_DrivingEvents_Decision", "\"ReviewStatus\" NOT IN ('Accepted', 'Dismissed') OR (\"ReviewedById\" IS NOT NULL AND \"ReviewedAt\" IS NOT NULL)");
                    table.CheckConstraint("CK_DrivingEvents_DismissNote", "\"ReviewStatus\" <> 'Dismissed' OR \"ReviewNote\" IS NOT NULL");
                    table.CheckConstraint("CK_DrivingEvents_DisputeData", "(\"ReviewStatus\" IN ('New', 'Reviewed') AND \"DisputeReason\" IS NULL AND \"DisputedAt\" IS NULL) OR (\"ReviewStatus\" IN ('Disputed', 'Accepted', 'Dismissed') AND \"DisputeReason\" IS NOT NULL AND \"DisputedAt\" IS NOT NULL)");
                    table.CheckConstraint("CK_DrivingEvents_Latitude", "\"Latitude\" BETWEEN -90 AND 90");
                    table.CheckConstraint("CK_DrivingEvents_Longitude", "\"Longitude\" BETWEEN -180 AND 180");
                    table.CheckConstraint("CK_DrivingEvents_ReviewStatus", "\"ReviewStatus\" IN ('New', 'Reviewed', 'Disputed', 'Accepted', 'Dismissed')");
                    table.CheckConstraint("CK_DrivingEvents_Severity", "\"Severity\" IN ('Low', 'Medium', 'High')");
                    table.CheckConstraint("CK_DrivingEvents_SpeedKmh", "\"SpeedKmh\" BETWEEN 0 AND 400");
                    table.CheckConstraint("CK_DrivingEvents_Type", "\"Type\" IN ('Speeding', 'HarshBraking', 'HarshAcceleration', 'SharpTurn', 'PhoneUse')");
                    table.ForeignKey(
                        name: "FK_DrivingEvents_Trips_TripId",
                        column: x => x.TripId,
                        principalTable: "Trips",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_DrivingEvents_Users_ReviewedById",
                        column: x => x.ReviewedById,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "CoachingSessionEvents",
                columns: table => new
                {
                    CoachingSessionId = table.Column<int>(type: "integer", nullable: false),
                    DrivingEventId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CoachingSessionEvents", x => new { x.CoachingSessionId, x.DrivingEventId });
                    table.ForeignKey(
                        name: "FK_CoachingSessionEvents_CoachingSessions_CoachingSessionId",
                        column: x => x.CoachingSessionId,
                        principalTable: "CoachingSessions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CoachingSessionEvents_DrivingEvents_DrivingEventId",
                        column: x => x.DrivingEventId,
                        principalTable: "DrivingEvents",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.InsertData(
                table: "Roles",
                columns: new[] { "Id", "Name" },
                values: new object[,]
                {
                    { 1, "Admin" },
                    { 2, "SafetyManager" },
                    { 3, "Driver" }
                });

            migrationBuilder.InsertData(
                table: "ScoreRules",
                columns: new[] { "Id", "EventType", "IsActive", "PenaltyPoints", "UpdatedAt" },
                values: new object[,]
                {
                    { 1, "Speeding", true, 10, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) },
                    { 2, "HarshBraking", true, 8, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) },
                    { 3, "HarshAcceleration", true, 6, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) },
                    { 4, "SharpTurn", true, 5, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) },
                    { 5, "PhoneUse", true, 15, new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc) }
                });

            migrationBuilder.CreateIndex(
                name: "IX_CoachingSessionEvents_DrivingEventId",
                table: "CoachingSessionEvents",
                column: "DrivingEventId");

            migrationBuilder.CreateIndex(
                name: "IX_CoachingSessions_DriverId_ScheduledAt",
                table: "CoachingSessions",
                columns: new[] { "DriverId", "ScheduledAt" });

            migrationBuilder.CreateIndex(
                name: "IX_CoachingSessions_ManagerId",
                table: "CoachingSessions",
                column: "ManagerId");

            migrationBuilder.CreateIndex(
                name: "IX_DrivingEvents_OccurredAt",
                table: "DrivingEvents",
                column: "OccurredAt");

            migrationBuilder.CreateIndex(
                name: "IX_DrivingEvents_ReviewedById",
                table: "DrivingEvents",
                column: "ReviewedById");

            migrationBuilder.CreateIndex(
                name: "IX_DrivingEvents_ReviewStatus",
                table: "DrivingEvents",
                column: "ReviewStatus");

            migrationBuilder.CreateIndex(
                name: "IX_DrivingEvents_TripId",
                table: "DrivingEvents",
                column: "TripId");

            migrationBuilder.CreateIndex(
                name: "IX_Notifications_UserId_IsRead_CreatedAt",
                table: "Notifications",
                columns: new[] { "UserId", "IsRead", "CreatedAt" },
                descending: new[] { false, false, true });

            migrationBuilder.CreateIndex(
                name: "UQ_Roles_Name",
                table: "Roles",
                column: "Name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "UQ_ScoreRules_EventType",
                table: "ScoreRules",
                column: "EventType",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Trips_DriverId_StartedAt",
                table: "Trips",
                columns: new[] { "DriverId", "StartedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_Trips_StartedAt",
                table: "Trips",
                column: "StartedAt");

            migrationBuilder.CreateIndex(
                name: "IX_Trips_VehicleId",
                table: "Trips",
                column: "VehicleId");

            migrationBuilder.CreateIndex(
                name: "UX_Trips_OneInProgressPerDriver",
                table: "Trips",
                column: "DriverId",
                unique: true,
                filter: "\"Status\" = 'InProgress'");

            migrationBuilder.CreateIndex(
                name: "IX_Users_RiskLevel",
                table: "Users",
                column: "RiskLevel");

            migrationBuilder.CreateIndex(
                name: "IX_Users_RoleId",
                table: "Users",
                column: "RoleId");

            migrationBuilder.CreateIndex(
                name: "UQ_Users_Email",
                table: "Users",
                column: "Email",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "UQ_Users_LicenceNumber",
                table: "Users",
                column: "LicenceNumber",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Vehicles_Type",
                table: "Vehicles",
                column: "Type");

            migrationBuilder.CreateIndex(
                name: "UQ_Vehicles_PlateNumber",
                table: "Vehicles",
                column: "PlateNumber",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CoachingSessionEvents");

            migrationBuilder.DropTable(
                name: "DriverScoreHistory");

            migrationBuilder.DropTable(
                name: "Notifications");

            migrationBuilder.DropTable(
                name: "ScoreRules");

            migrationBuilder.DropTable(
                name: "CoachingSessions");

            migrationBuilder.DropTable(
                name: "DrivingEvents");

            migrationBuilder.DropTable(
                name: "Trips");

            migrationBuilder.DropTable(
                name: "Users");

            migrationBuilder.DropTable(
                name: "Vehicles");

            migrationBuilder.DropTable(
                name: "Roles");
        }
    }
}
