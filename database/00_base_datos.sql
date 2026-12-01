/* =============================================================================
   00 - Base de datos
   Crea la base VooxellPromos (idempotente) y activa READ_COMMITTED_SNAPSHOT para
   que las lecturas de monitoreo (sondeo / SSE) no se bloqueen con las escrituras
   del proceso de recálculo ni con las ediciones de promociones.
   Compatible con SQL Server 2022 (nivel de compatibilidad 160).
============================================================================= */
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF DB_ID(N'VooxellPromos') IS NULL
BEGIN
    PRINT N'Creando base de datos VooxellPromos...';
    CREATE DATABASE VooxellPromos COLLATE Modern_Spanish_CI_AS;
END
GO

IF EXISTS (SELECT 1 FROM sys.databases WHERE name = N'VooxellPromos' AND is_read_committed_snapshot_on = 0)
BEGIN
    ALTER DATABASE VooxellPromos SET READ_COMMITTED_SNAPSHOT ON WITH ROLLBACK IMMEDIATE;
END
GO

IF EXISTS (SELECT 1 FROM sys.databases WHERE name = N'VooxellPromos' AND compatibility_level < 160)
BEGIN
    ALTER DATABASE VooxellPromos SET COMPATIBILITY_LEVEL = 160;
END
GO
