/* =============================================================================
   02 - Funciones y procedimientos almacenados (CREATE OR ALTER => re-ejecutable)

   Convención de errores de negocio (THROW >= 50000, la app los traduce a HTTP):
     51000  Validación de datos                 -> 400 / 422
     51404  Registro no encontrado              -> 404
     51409  Conflicto de concurrencia (version) -> 409
     51410  Código de promoción duplicado       -> 409
     51423  Ya hay un recálculo en curso        -> 409
============================================================================= */
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
USE VooxellPromos;
GO

/* =============================================================================
   FUNCIONES
============================================================================= */

/* Valida reglas de negocio de una promoción. Devuelve NULL si es válida o el
   mensaje de error. Es la última línea de defensa: el formulario valida lo mismo
   con zod, pero la base no confía en el cliente. */
CREATE OR ALTER FUNCTION dbo.fn_promocion_validar
(
    @tipo          VARCHAR(20),
    @parametros    NVARCHAR(MAX),
    @categoria_id  INT,
    @vigente_desde DATE,
    @vigente_hasta DATE
)
RETURNS NVARCHAR(200)
AS
BEGIN
    IF @vigente_desde IS NULL OR @vigente_hasta IS NULL
        RETURN N'Las fechas de vigencia son obligatorias.';
    IF @vigente_hasta < @vigente_desde
        RETURN N'La fecha de fin no puede ser anterior a la de inicio.';
    IF NOT EXISTS (SELECT 1 FROM dbo.categoria WHERE id = @categoria_id AND activo = 1)
        RETURN N'La categoría no existe o está inactiva.';
    IF @parametros IS NULL OR ISJSON(@parametros, OBJECT) = 0
        RETURN N'Los parámetros deben ser un objeto JSON válido.';

    DECLARE @valor DECIMAL(12, 2), @extra DECIMAL(12, 2), @producto_id INT;

    IF @tipo = 'PORCENTAJE'
    BEGIN
        SET @valor = TRY_CAST(JSON_VALUE(@parametros, '$.porcentaje') AS DECIMAL(12, 2));
        IF @valor IS NULL OR @valor < 1 OR @valor > 90
            RETURN N'El porcentaje debe estar entre 1 y 90.';
        IF JSON_VALUE(@parametros, '$.tope') IS NOT NULL
        BEGIN
            SET @extra = TRY_CAST(JSON_VALUE(@parametros, '$.tope') AS DECIMAL(12, 2));
            IF @extra IS NULL OR @extra <= 0
                RETURN N'El tope debe ser un monto mayor a 0.';
        END
        RETURN NULL;
    END

    IF @tipo = 'MONTO_FIJO'
    BEGIN
        SET @valor = TRY_CAST(JSON_VALUE(@parametros, '$.monto') AS DECIMAL(12, 2));
        SET @extra = TRY_CAST(JSON_VALUE(@parametros, '$.compraMinima') AS DECIMAL(12, 2));
        IF @valor IS NULL OR @valor <= 0
            RETURN N'El monto debe ser mayor a 0.';
        IF @extra IS NULL OR @extra < 0
            RETURN N'La compra mínima es obligatoria y no puede ser negativa.';
        RETURN NULL;
    END

    IF @tipo = 'DOS_POR_UNO'
    BEGIN
        SET @producto_id = TRY_CAST(JSON_VALUE(@parametros, '$.productoId') AS INT);
        IF @producto_id IS NULL
            RETURN N'Debe indicar el producto.';
        IF NOT EXISTS (SELECT 1 FROM dbo.producto
                       WHERE id = @producto_id AND activo = 1 AND categoria_id = @categoria_id)
            RETURN N'El producto no existe, está inactivo o no pertenece a la categoría.';
        RETURN NULL;
    END

    IF @tipo = 'PRECIO_ESPECIAL'
    BEGIN
        SET @valor = TRY_CAST(JSON_VALUE(@parametros, '$.precio') AS DECIMAL(12, 2));
        IF @valor IS NULL OR @valor <= 0
            RETURN N'El precio especial debe ser mayor a 0.';
        RETURN NULL;
    END

    RETURN N'Tipo de promoción no válido.';
END
GO

/* Instantánea JSON de los campos de negocio de una promoción. Se usa para los
   valores anteriores / nuevos del historial y para detectar "guardados sin cambios". */
CREATE OR ALTER FUNCTION dbo.fn_promocion_snapshot (@id INT)
RETURNS NVARCHAR(MAX)
AS
BEGIN
    RETURN
    (
        SELECT  p.codigo,
                p.nombre,
                p.categoria_id,
                c.nombre                 AS categoria,
                p.tipo,
                JSON_QUERY(p.parametros) AS parametros,
                pr.nombre                AS producto,
                p.vigente_desde,
                p.vigente_hasta,
                p.activo
        FROM dbo.promocion AS p
        INNER JOIN dbo.categoria AS c ON c.id = p.categoria_id
        LEFT JOIN dbo.producto AS pr
               ON p.tipo = 'DOS_POR_UNO'
              AND pr.id = TRY_CAST(JSON_VALUE(p.parametros, '$.productoId') AS INT)
        WHERE p.id = @id
        FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES
    );
END
GO

/* Filtro reutilizable del listado (TVF en línea: el optimizador la expande en la
   consulta que la usa, así no duplicamos el WHERE entre el COUNT y la página). */
CREATE OR ALTER FUNCTION dbo.fn_promocion_filtrar
(
    @categoria_id INT,
    @tipo         VARCHAR(20),
    @activo       BIT,
    @vigencia     VARCHAR(10),
    @patron       NVARCHAR(210),
    @hoy          DATE
)
RETURNS TABLE
AS
RETURN
(
    SELECT p.id
    FROM dbo.promocion AS p
    WHERE (@categoria_id IS NULL OR p.categoria_id = @categoria_id)
      AND (@tipo         IS NULL OR p.tipo = @tipo)
      AND (@activo       IS NULL OR p.activo = @activo)
      AND (@vigencia     IS NULL
           OR (@vigencia = 'VIGENTE' AND p.vigente_desde <= @hoy AND p.vigente_hasta >= @hoy)
           OR (@vigencia = 'PROXIMA' AND p.vigente_desde >  @hoy)
           OR (@vigencia = 'VENCIDA' AND p.vigente_hasta <  @hoy))
      AND (@patron       IS NULL OR p.codigo LIKE @patron OR p.nombre LIKE @patron)
);
GO

/* =============================================================================
   CATÁLOGOS
============================================================================= */
CREATE OR ALTER PROCEDURE dbo.usp_categoria_listar
AS
BEGIN
    SET NOCOUNT ON;
    SELECT id, codigo, nombre
    FROM dbo.categoria
    WHERE activo = 1
    ORDER BY nombre;
END
GO

CREATE OR ALTER PROCEDURE dbo.usp_producto_listar
    @categoria_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT id, sku, nombre, categoria_id, precio_base
    FROM dbo.producto
    WHERE activo = 1
      AND (@categoria_id IS NULL OR categoria_id = @categoria_id)
    ORDER BY nombre;
END
GO

/* =============================================================================
   PROMOCIONES
============================================================================= */

CREATE OR ALTER PROCEDURE dbo.usp_promocion_obtener
    @id  INT,
    @hoy DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET @hoy = COALESCE(@hoy, CAST(SYSDATETIME() AS DATE));

    SELECT  p.id, p.codigo, p.nombre, p.categoria_id, c.nombre AS categoria_nombre,
            p.tipo, p.parametros, pr.nombre AS producto_nombre,
            p.vigente_desde, p.vigente_hasta, p.activo,
            p.version, p.creado_en, p.actualizado_por, p.actualizado_en,
            CASE WHEN @hoy < p.vigente_desde THEN 'PROXIMA'
                 WHEN @hoy > p.vigente_hasta THEN 'VENCIDA'
                 ELSE 'VIGENTE' END AS vigencia
    FROM dbo.promocion AS p
    INNER JOIN dbo.categoria AS c ON c.id = p.categoria_id
    LEFT JOIN dbo.producto AS pr
           ON p.tipo = 'DOS_POR_UNO'
          AND pr.id = TRY_CAST(JSON_VALUE(p.parametros, '$.productoId') AS INT)
    WHERE p.id = @id;
END
GO

/* Listado paginado en el servidor. Devuelve 2 result sets: [0] total, [1] página.
   OPTION (RECOMPILE) evita un plan "único" malo por parameter sniffing en una
   consulta con filtros opcionales del tipo (@x IS NULL OR col = @x). */
CREATE OR ALTER PROCEDURE dbo.usp_promocion_listar
    @categoria_id  INT           = NULL,
    @tipo          VARCHAR(20)   = NULL,
    @activo        BIT           = NULL,
    @vigencia      VARCHAR(10)   = NULL,   -- VIGENTE | PROXIMA | VENCIDA
    @busqueda      NVARCHAR(100) = NULL,
    @pagina        INT           = 1,
    @tamano_pagina INT           = 10,
    @hoy           DATE          = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @pagina IS NULL OR @pagina < 1 SET @pagina = 1;
    IF @tamano_pagina IS NULL OR @tamano_pagina NOT BETWEEN 1 AND 100 SET @tamano_pagina = 10;
    IF @vigencia IS NOT NULL AND @vigencia NOT IN ('VIGENTE', 'PROXIMA', 'VENCIDA')
        THROW 51000, N'Filtro de vigencia no válido.', 1;
    SET @hoy = COALESCE(@hoy, CAST(SYSDATETIME() AS DATE));

    -- Búsqueda libre: se escapan los comodines de LIKE para que el texto sea literal.
    DECLARE @patron NVARCHAR(210) = NULLIF(LTRIM(RTRIM(@busqueda)), N'');
    IF @patron IS NOT NULL
        SET @patron = N'%' + REPLACE(REPLACE(REPLACE(@patron, N'[', N'[[]'), N'%', N'[%]'), N'_', N'[_]') + N'%';

    SELECT COUNT(*) AS total
    FROM dbo.fn_promocion_filtrar(@categoria_id, @tipo, @activo, @vigencia, @patron, @hoy)
    OPTION (RECOMPILE);

    SELECT  p.id, p.codigo, p.nombre, p.categoria_id, c.nombre AS categoria_nombre,
            p.tipo, p.parametros, pr.nombre AS producto_nombre,
            p.vigente_desde, p.vigente_hasta, p.activo,
            p.version, p.creado_en, p.actualizado_por, p.actualizado_en,
            CASE WHEN @hoy < p.vigente_desde THEN 'PROXIMA'
                 WHEN @hoy > p.vigente_hasta THEN 'VENCIDA'
                 ELSE 'VIGENTE' END AS vigencia
    FROM dbo.fn_promocion_filtrar(@categoria_id, @tipo, @activo, @vigencia, @patron, @hoy) AS f
    INNER JOIN dbo.promocion AS p ON p.id = f.id
    INNER JOIN dbo.categoria AS c ON c.id = p.categoria_id
    LEFT JOIN dbo.producto AS pr
           ON p.tipo = 'DOS_POR_UNO'
          AND pr.id = TRY_CAST(JSON_VALUE(p.parametros, '$.productoId') AS INT)
    ORDER BY p.actualizado_en DESC, p.id DESC
    OFFSET (@pagina - 1) * @tamano_pagina ROWS
    FETCH NEXT @tamano_pagina ROWS ONLY
    OPTION (RECOMPILE);
END
GO

/* Alta: valida, inserta y escribe el historial en la MISMA transacción. */
CREATE OR ALTER PROCEDURE dbo.usp_promocion_crear
    @codigo        VARCHAR(30),
    @nombre        NVARCHAR(120),
    @categoria_id  INT,
    @tipo          VARCHAR(20),
    @parametros    NVARCHAR(MAX),
    @vigente_desde DATE,
    @vigente_hasta DATE,
    @activo        BIT,
    @usuario       NVARCHAR(100)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    SET @codigo = UPPER(LTRIM(RTRIM(@codigo)));
    SET @nombre = LTRIM(RTRIM(@nombre));

    IF NULLIF(@codigo, '') IS NULL OR NULLIF(@nombre, N'') IS NULL
        THROW 51000, N'El código y el nombre son obligatorios.', 1;
    IF NULLIF(LTRIM(RTRIM(@usuario)), N'') IS NULL
        THROW 51000, N'El usuario de auditoría es obligatorio.', 1;

    DECLARE @error NVARCHAR(200) = dbo.fn_promocion_validar(@tipo, @parametros, @categoria_id, @vigente_desde, @vigente_hasta);
    IF @error IS NOT NULL
        THROW 51000, @error, 1;

    DECLARE @id INT, @ahora DATETIME2(3) = SYSUTCDATETIME();

    BEGIN TRY
        BEGIN TRANSACTION;

        -- UPDLOCK + HOLDLOCK: bloquea el rango del código para que dos altas
        -- simultáneas con el mismo código no pasen ambas la verificación.
        IF EXISTS (SELECT 1 FROM dbo.promocion WITH (UPDLOCK, HOLDLOCK) WHERE codigo = @codigo)
            THROW 51410, N'Ya existe una promoción con ese código.', 1;

        INSERT INTO dbo.promocion
            (codigo, nombre, categoria_id, tipo, parametros, vigente_desde, vigente_hasta,
             activo, creado_en, actualizado_por, actualizado_en)
        VALUES
            (@codigo, @nombre, @categoria_id, @tipo, @parametros, @vigente_desde, @vigente_hasta,
             ISNULL(@activo, 1), @ahora, @usuario, @ahora);

        SET @id = CAST(SCOPE_IDENTITY() AS INT);

        INSERT INTO dbo.promocion_historial (promocion_id, operacion, valores_anteriores, valores_nuevos, usuario, fecha)
        VALUES (@id, 'INSERT', NULL, dbo.fn_promocion_snapshot(@id), @usuario, @ahora);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH

    EXEC dbo.usp_promocion_obtener @id = @id;
END
GO

/* Edición con control de concurrencia optimista:
   - El cliente envía la "version" (rowversion) que leyó.
   - Si no coincide con la actual => THROW 51409 (otro usuario la modificó).
   - El UPDATE además filtra por version (doble protección).
   - El historial se escribe en la misma transacción; si nada cambió se hace
     ROLLBACK para no "gastar" una versión ni ensuciar la auditoría. */
CREATE OR ALTER PROCEDURE dbo.usp_promocion_actualizar
    @id            INT,
    @version       BINARY(8),
    @codigo        VARCHAR(30),
    @nombre        NVARCHAR(120),
    @categoria_id  INT,
    @tipo          VARCHAR(20),
    @parametros    NVARCHAR(MAX),
    @vigente_desde DATE,
    @vigente_hasta DATE,
    @activo        BIT,
    @usuario       NVARCHAR(100)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    SET @codigo = UPPER(LTRIM(RTRIM(@codigo)));
    SET @nombre = LTRIM(RTRIM(@nombre));

    IF @version IS NULL
        THROW 51000, N'La versión es obligatoria para editar.', 1;
    IF NULLIF(@codigo, '') IS NULL OR NULLIF(@nombre, N'') IS NULL
        THROW 51000, N'El código y el nombre son obligatorios.', 1;
    IF NULLIF(LTRIM(RTRIM(@usuario)), N'') IS NULL
        THROW 51000, N'El usuario de auditoría es obligatorio.', 1;

    DECLARE @error NVARCHAR(200) = dbo.fn_promocion_validar(@tipo, @parametros, @categoria_id, @vigente_desde, @vigente_hasta);
    IF @error IS NOT NULL
        THROW 51000, @error, 1;

    DECLARE @version_actual BINARY(8),
            @anteriores     NVARCHAR(MAX),
            @nuevos         NVARCHAR(MAX),
            @ahora          DATETIME2(3) = SYSUTCDATETIME();

    BEGIN TRY
        BEGIN TRANSACTION;

        SELECT @version_actual = version
        FROM dbo.promocion WITH (UPDLOCK, HOLDLOCK)
        WHERE id = @id;

        IF @version_actual IS NULL
            THROW 51404, N'La promoción no existe.', 1;
        IF @version_actual <> @version
            THROW 51409, N'La promoción fue modificada por otra persona mientras la editabas.', 1;
        IF EXISTS (SELECT 1 FROM dbo.promocion WITH (UPDLOCK, HOLDLOCK) WHERE codigo = @codigo AND id <> @id)
            THROW 51410, N'Ya existe otra promoción con ese código.', 1;

        SET @anteriores = dbo.fn_promocion_snapshot(@id);

        UPDATE dbo.promocion
        SET codigo          = @codigo,
            nombre          = @nombre,
            categoria_id    = @categoria_id,
            tipo            = @tipo,
            parametros      = @parametros,
            vigente_desde   = @vigente_desde,
            vigente_hasta   = @vigente_hasta,
            activo          = ISNULL(@activo, activo),
            actualizado_por = @usuario,
            actualizado_en  = @ahora
        WHERE id = @id
          AND version = @version;

        IF @@ROWCOUNT = 0
            THROW 51409, N'La promoción fue modificada por otra persona mientras la editabas.', 1;

        SET @nuevos = dbo.fn_promocion_snapshot(@id);

        IF @nuevos = @anteriores
        BEGIN
            ROLLBACK TRANSACTION;   -- sin cambios reales: se conserva versión y no se audita
        END
        ELSE
        BEGIN
            INSERT INTO dbo.promocion_historial (promocion_id, operacion, valores_anteriores, valores_nuevos, usuario, fecha)
            VALUES (@id, 'UPDATE', @anteriores, @nuevos, @usuario, @ahora);

            COMMIT TRANSACTION;
        END
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH

    EXEC dbo.usp_promocion_obtener @id = @id;
END
GO

CREATE OR ALTER PROCEDURE dbo.usp_promocion_historial
    @promocion_id INT
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.promocion WHERE id = @promocion_id)
        THROW 51404, N'La promoción no existe.', 1;

    SELECT id, promocion_id, operacion, valores_anteriores, valores_nuevos, usuario, fecha
    FROM dbo.promocion_historial
    WHERE promocion_id = @promocion_id
    ORDER BY fecha DESC, id DESC;
END
GO

/* =============================================================================
   RECÁLCULO DE PRECIOS
============================================================================= */

CREATE OR ALTER PROCEDURE dbo.usp_recalculo_obtener
    @id INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT id, estado, progreso, iniciado_por, inicio, fin,
           productos_total, productos_procesados, mensaje, ultimo_latido
    FROM dbo.recalculo_ejecucion
    WHERE id = @id;
END
GO

/* Marca como ERROR las ejecuciones activas sin latido reciente (p. ej. el
   servidor se reinició a mitad del proceso). Evita bloqueos permanentes. */
CREATE OR ALTER PROCEDURE dbo.usp_recalculo_marcar_huerfanas
    @segundos_sin_latido INT = 30
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE dbo.recalculo_ejecucion
    SET estado  = 'ERROR',
        fin     = SYSUTCDATETIME(),
        mensaje = N'Ejecución interrumpida: el proceso dejó de reportar avance.'
    WHERE estado IN ('PENDIENTE', 'EN_CURSO')
      AND ultimo_latido < DATEADD(SECOND, -@segundos_sin_latido, SYSUTCDATETIME());
END
GO

/* Devuelve la ejecución activa (PENDIENTE / EN_CURSO) o ningún registro. */
CREATE OR ALTER PROCEDURE dbo.usp_recalculo_activa
AS
BEGIN
    SET NOCOUNT ON;
    SELECT TOP (1) id, estado, progreso, iniciado_por, inicio, fin,
           productos_total, productos_procesados, mensaje, ultimo_latido
    FROM dbo.recalculo_ejecucion
    WHERE estado IN ('PENDIENTE', 'EN_CURSO')
    ORDER BY id DESC;
END
GO

/* Inicia una ejecución. Serializa con sp_getapplock (dos clics simultáneos no
   pueden crear dos ejecuciones) y además existe el índice único filtrado
   UX_recalculo_una_activa como garantía final del motor. */
CREATE OR ALTER PROCEDURE dbo.usp_recalculo_iniciar
    @usuario             NVARCHAR(100),
    @segundos_sin_latido INT = 30
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NULLIF(LTRIM(RTRIM(@usuario)), N'') IS NULL
        THROW 51000, N'El usuario es obligatorio.', 1;

    DECLARE @id INT, @resultado_lock INT;

    BEGIN TRY
        BEGIN TRANSACTION;

        EXEC @resultado_lock = sys.sp_getapplock
             @Resource    = N'recalculo_precios',
             @LockMode    = N'Exclusive',
             @LockOwner   = N'Transaction',
             @LockTimeout = 5000;

        IF @resultado_lock < 0
            THROW 51423, N'No fue posible reservar el proceso de recálculo. Intenta nuevamente.', 1;

        EXEC dbo.usp_recalculo_marcar_huerfanas @segundos_sin_latido = @segundos_sin_latido;

        IF EXISTS (SELECT 1 FROM dbo.recalculo_ejecucion WHERE estado IN ('PENDIENTE', 'EN_CURSO'))
            THROW 51423, N'Ya hay un recálculo de precios en curso.', 1;

        INSERT INTO dbo.recalculo_ejecucion
            (estado, progreso, iniciado_por, inicio, productos_total, productos_procesados, ultimo_latido)
        SELECT 'PENDIENTE', 0, @usuario, SYSUTCDATETIME(), COUNT(*), 0, SYSUTCDATETIME()
        FROM dbo.producto
        WHERE activo = 1;

        SET @id = CAST(SCOPE_IDENTITY() AS INT);

        COMMIT TRANSACTION;   -- libera también el applock (owner = Transaction)
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        IF ERROR_NUMBER() IN (2601, 2627)   -- índice único filtrado: carrera perdida
            THROW 51423, N'Ya hay un recálculo de precios en curso.', 1;
        THROW;
    END CATCH

    EXEC dbo.usp_recalculo_obtener @id = @id;
END
GO

/* Reporta avance (y latido). Devuelve filas_afectadas = 0 si la ejecución ya
   no está activa (p. ej. fue marcada huérfana): el proceso debe detenerse. */
CREATE OR ALTER PROCEDURE dbo.usp_recalculo_reportar_avance
    @id                   INT,
    @progreso             TINYINT,
    @productos_procesados INT
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE dbo.recalculo_ejecucion
    SET estado               = 'EN_CURSO',
        progreso             = CASE WHEN @progreso > 99 THEN 99 ELSE @progreso END,
        productos_procesados = CASE WHEN @productos_procesados > productos_total
                                    THEN productos_total ELSE @productos_procesados END,
        ultimo_latido        = SYSUTCDATETIME()
    WHERE id = @id
      AND estado IN ('PENDIENTE', 'EN_CURSO');

    SELECT @@ROWCOUNT AS filas_afectadas;
END
GO

CREATE OR ALTER PROCEDURE dbo.usp_recalculo_finalizar
    @id      INT,
    @estado  VARCHAR(10),
    @mensaje NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @estado NOT IN ('OK', 'ERROR')
        THROW 51000, N'Estado final no válido.', 1;

    UPDATE dbo.recalculo_ejecucion
    SET estado               = @estado,
        progreso             = CASE WHEN @estado = 'OK' THEN 100 ELSE progreso END,
        productos_procesados = CASE WHEN @estado = 'OK' THEN productos_total ELSE productos_procesados END,
        fin                  = SYSUTCDATETIME(),
        ultimo_latido        = SYSUTCDATETIME(),
        mensaje              = @mensaje
    WHERE id = @id
      AND estado IN ('PENDIENTE', 'EN_CURSO');

    SELECT @@ROWCOUNT AS filas_afectadas;
END
GO

CREATE OR ALTER PROCEDURE dbo.usp_recalculo_listar
    @pagina        INT = 1,
    @tamano_pagina INT = 10
AS
BEGIN
    SET NOCOUNT ON;

    IF @pagina IS NULL OR @pagina < 1 SET @pagina = 1;
    IF @tamano_pagina IS NULL OR @tamano_pagina NOT BETWEEN 1 AND 100 SET @tamano_pagina = 10;

    SELECT COUNT(*) AS total FROM dbo.recalculo_ejecucion;

    SELECT id, estado, progreso, iniciado_por, inicio, fin,
           productos_total, productos_procesados, mensaje, ultimo_latido
    FROM dbo.recalculo_ejecucion
    ORDER BY inicio DESC, id DESC
    OFFSET (@pagina - 1) * @tamano_pagina ROWS
    FETCH NEXT @tamano_pagina ROWS ONLY;
END
GO
