using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SafeDrive.Infra.Data.Migrations
{
    /// <inheritdoc />
    public partial class OneTripPerVehicle : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "UX_Trips_OneInProgressPerVehicle",
                table: "Trips",
                column: "VehicleId",
                unique: true,
                filter: "\"Status\" = 'InProgress'");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "UX_Trips_OneInProgressPerVehicle",
                table: "Trips");
        }
    }
}
