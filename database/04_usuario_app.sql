/* =============================================================================
   04 - Login/usuario de la aplicación (usa variables SQLCMD)
   Ejecutar con sqlcmd (o SSMS en "Modo SQLCMD"):
     sqlcmd -S localhost -U sa -P <pwd> -C -I -i 04_usuario_app.sql ^
            -v APP_DB_USER="vooxell_app" APP_DB_PASSWORD="<pwd-app>"
   La contraseña no se versiona: llega desde variables de entorno (.env).
============================================================================= */
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF SUSER_ID(N'$(APP_DB_USER)') IS NULL
    CREATE LOGIN [$(APP_DB_USER)]
        WITH PASSWORD = N'$(APP_DB_PASSWORD)',
             DEFAULT_DATABASE = [VooxellPromos],
             CHECK_POLICY = ON;
ELSE
    ALTER LOGIN [$(APP_DB_USER)] WITH PASSWORD = N'$(APP_DB_PASSWORD)';
GO

USE VooxellPromos;
GO

IF DATABASE_PRINCIPAL_ID(N'$(APP_DB_USER)') IS NULL
    CREATE USER [$(APP_DB_USER)] FOR LOGIN [$(APP_DB_USER)] WITH DEFAULT_SCHEMA = dbo;
GO

IF IS_ROLEMEMBER(N'rol_app_promociones', N'$(APP_DB_USER)') = 0
    ALTER ROLE rol_app_promociones ADD MEMBER [$(APP_DB_USER)];
GO
