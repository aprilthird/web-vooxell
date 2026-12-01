/* =============================================================================
   03 - Seguridad: rol de mínimo privilegio para la aplicación
   La app SOLO puede ejecutar procedimientos almacenados del esquema dbo.
   No tiene SELECT/INSERT/UPDATE/DELETE directo sobre las tablas: el acceso a
   datos ocurre por "ownership chaining" dentro de los procedimientos, por lo
   que toda escritura pasa obligatoriamente por la lógica que audita.
============================================================================= */
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
USE VooxellPromos;
GO

IF DATABASE_PRINCIPAL_ID(N'rol_app_promociones') IS NULL
    CREATE ROLE rol_app_promociones AUTHORIZATION dbo;
GO

GRANT EXECUTE ON SCHEMA::dbo TO rol_app_promociones;
GO
