using System.Text;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using uOrgHub.Accounts;
using uOrgHub.API.Middleware;
using uOrgHub.API.Services;
using uOrgHub.Auth;
using uOrgHub.Auth.Seeders;
using uOrgHub.Settings.Seeders;
using uOrgHub.HR;
using uOrgHub.Inventory;
using uOrgHub.Procurement;
using uOrgHub.Projects;
using uOrgHub.Settings;
using uOrgHub.Sms;
using uOrgHub.Shared.Data;
using uOrgHub.Shared.Models;
using uOrgHub.Shared.Services;
using uOrgHub.Shared.Export;
using uOrgHub.API.Services.Storage;

AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);

QuestPDF.Settings.License = QuestPDF.Infrastructure.LicenseType.Community;

var builder = WebApplication.CreateBuilder(args);

// Database
builder.Services.AddDbContext<AppDbContext>((sp, options) =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection"))
           .AddInterceptors(sp.GetRequiredService<AuditInterceptor>()));

builder.Services.AddScoped<AuditInterceptor>();
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentCompanyAccessor, CurrentCompanyAccessor>();

// JWT Authentication
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["JwtSettings:Issuer"],
            ValidAudience = builder.Configuration["JwtSettings:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(builder.Configuration["JwtSettings:SecretKey"]!)),
            ClockSkew = TimeSpan.Zero,
            NameClaimType = System.Security.Claims.ClaimTypes.NameIdentifier,
            RoleClaimType = System.Security.Claims.ClaimTypes.Role,
        };
    });

// Memory cache for permission caching
builder.Services.AddMemoryCache();

// Export Service
builder.Services.AddScoped<IExportService, ExportService>();

// File storage (local)
builder.Services.AddLocalFileStorage(opts =>
{
    opts.RootFolder = "uploads";
    opts.UrlPrefix = "/uploads";
    opts.ThumbnailMaxEdge = 256;
    opts.DisplayMaxEdge = 800;
    opts.JpegQuality = 85;
});

// Attachments (shared, auth-gated file attachments for any module)
builder.Services.AddAttachments(builder.Configuration);

// Dashboard
builder.Services.AddScoped<IDashboardService, DashboardService>();

// Cross-module services
builder.Services.AddScoped<IEmployeeWithUserService, EmployeeWithUserService>();
// Customer / vendor / client name + phone, for modules that message a party from another module.
builder.Services.AddScoped<uOrgHub.Shared.Services.IPartyContactDirectory, PartyContactDirectory>();
builder.Services.AddScoped<EmployeeProfilePictureService>();
builder.Services.AddScoped<IUserProfilePictureResolver, UserProfilePictureResolver>();

// HR Module
builder.Services.AddHRModule();

// HR Dashboard Service
builder.Services.AddScoped<IHRDashboardService, HRDashboardService>();

// Accounts Module
builder.Services.AddAccountsModule();

// Inventory Module
builder.Services.AddInventoryModule();

// Procurement Module
builder.Services.AddProcurementModule();

// Projects Module
builder.Services.AddProjectsModule();

// Auth Module
builder.Services.AddAuthModule();

// Settings Module
builder.Services.AddSettingsModule();

// SMS Module (gateways, sending, history; background dispatch worker)
builder.Services.AddSmsModule();

// Dashboard Service
builder.Services.AddScoped<IDashboardService, DashboardService>();

// Theme Service
builder.Services.AddScoped<IThemeService, ThemeService>();

// Menu Service
builder.Services.AddScoped<IMenuService, MenuService>();

// Controllers
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
        // Stored times are UTC; send them marked as such so browsers show local time correctly.
        options.JsonSerializerOptions.Converters.Add(new uOrgHub.Shared.Json.UtcDateTimeJsonConverter());
    });

// Model binding / validation failures return ApiResponse<T> like every other endpoint, and name
// the offending field. Without this the framework answers a malformed body with the useless
// "The dto field is required."
builder.Services.Configure<ApiBehaviorOptions>(options =>
{
    options.InvalidModelStateResponseFactory = context =>
    {
        var modelErrors = context.ModelState
            .Where(entry => entry.Value is not null && entry.Value.Errors.Count > 0)
            .SelectMany(entry => entry.Value!.Errors.Select(error => new
            {
                Field = entry.Key,
                Message = string.IsNullOrWhiteSpace(error.ErrorMessage)
                    ? error.Exception?.Message ?? "Invalid value."
                    : error.ErrorMessage,
            }))
            .ToList();

        // A body that fails to deserialize yields both a precise JSON-path error (e.g. "$.status")
        // and a generic "The dto field is required." — keep the precise ones when present.
        var precise = modelErrors.Where(e => e.Field.StartsWith('$')).ToList();
        var selected = precise.Count > 0 ? precise : modelErrors;

        var errors = selected
            .Select(e => string.IsNullOrWhiteSpace(e.Field) ? e.Message : $"{e.Field}: {e.Message}")
            .ToList();

        var response = ApiResponse<object>.Fail(
            errors.FirstOrDefault() ?? "The request payload is invalid.",
            errors);

        return new BadRequestObjectResult(response);
    };
});
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.CustomSchemaIds(t => t.FullName?.Replace("+", "_") ?? t.Name);
    c.ResolveConflictingActions(apiDescriptions => apiDescriptions.First());
    c.AddSecurityDefinition("Bearer", new Microsoft.OpenApi.Models.OpenApiSecurityScheme
    {
        Name = "Authorization", Type = Microsoft.OpenApi.Models.SecuritySchemeType.Http,
        Scheme = "bearer", BearerFormat = "JWT", In = Microsoft.OpenApi.Models.ParameterLocation.Header,
    });
    c.AddSecurityRequirement(new Microsoft.OpenApi.Models.OpenApiSecurityRequirement
    {
        {
            new Microsoft.OpenApi.Models.OpenApiSecurityScheme { Reference = new Microsoft.OpenApi.Models.OpenApiReference { Type = Microsoft.OpenApi.Models.ReferenceType.SecurityScheme, Id = "Bearer" } },
            Array.Empty<string>()
        }
    });
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        var configured = builder.Configuration["AllowedOrigins"]?
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            ?? [];

        if (configured.Length > 0)
            policy.WithOrigins(configured).AllowAnyHeader().AllowAnyMethod().AllowCredentials();
        else
            policy.SetIsOriginAllowed(o => new Uri(o).Host == "localhost")
                  .AllowAnyHeader().AllowAnyMethod().AllowCredentials();
    });
});

var app = builder.Build();

app.UseCors("AllowFrontend");

// Middleware order (MUST be exact):
app.UseMiddleware<MaintenanceMiddleware>();
app.UseMiddleware<ExceptionMiddleware>();
app.UseMiddleware<AccessLogMiddleware>();
app.UseAuthentication();
app.UseAuthorization();
app.UseMiddleware<PermissionMiddleware>();

// Auto-migrate on startup
using (var scope = app.Services.CreateScope())
{
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
    var migrated = false;
    try
    {
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.Database.Migrate();
        migrated = true;
    }
    catch (Exception ex)
    {
        logger.LogWarning(ex, "Database migration skipped: {Message}", ex.Message);
        Console.WriteLine($"Database migration skipped: {ex.Message}\nThe application will continue without applying migrations.");
    }

    if (migrated)
    {
        try
        {
            var seeder = scope.ServiceProvider.GetRequiredService<IAuthSeeder>();
            await seeder.SeedAsync();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Auth seeding failed: {Message}", ex.Message);
        }

        try
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await SettingsSeeder.SeedAsync(db);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Settings seeding failed: {Message}", ex.Message);
        }
    }
}

app.UseStaticFiles();

// Serve user uploads from an explicit physical path so they work regardless of how the
// app is launched. In Development, default static files come from the project wwwroot via
// the static-web-assets manifest, but uploads are written to {ContentRoot}/wwwroot/uploads —
// map that folder to "/uploads" directly so uploaded images are always served.
var uploadsPhysicalPath = Path.Combine(app.Environment.ContentRootPath, "wwwroot", "uploads");
Directory.CreateDirectory(uploadsPhysicalPath);
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new Microsoft.Extensions.FileProviders.PhysicalFileProvider(uploadsPhysicalPath),
    RequestPath = "/uploads",
});

app.UseSwagger();
app.UseSwaggerUI();
app.UseHttpsRedirection();
app.MapControllers();

Console.WriteLine("=== uOrgHub API STARTED ===");

app.Run();
