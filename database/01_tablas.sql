/* =============================================================================
   01 - Tablas, restricciones e índices (idempotente)

   Tablas pedidas:    promocion, promocion_historial, recalculo_ejecucion
   Tablas agregadas:  categoria, producto
     - categoria: la promoción aplica "sobre una categoría"; normalizarla evita
       textos libres inconsistentes y permite el filtro del listado por FK.
     - producto: DOS_POR_UNO "pide el producto" (debe existir y pertenecer a la
       categoría) y el recálculo reporta "productos procesados" sobre un total real.

   Columnas agregadas (justificación):
     - promocion.creado_en: fecha de alta, útil para ordenar y auditar sin ir al historial.
     - recalculo_ejecucion.productos_total: permite mostrar "N de M procesados".
     - recalculo_ejecucion.ultimo_latido: latido (heartbeat) del proceso; si el
       servidor de la app se cae a mitad de ejecución, la ejecución queda huérfana
       y se marca como ERROR para no bloquear nuevas ejecuciones para siempre.
     - recalculo_ejecucion.ranura: columna constante (=1) usada por un índice único
       filtrado que garantiza, a nivel de motor, UNA sola ejecución activa.
============================================================================= */
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
USE VooxellPromos;
GO

/* ---------------------------------------------------------------- categoria */
IF OBJECT_ID(N'dbo.categoria', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.categoria
    (
        id      INT IDENTITY(1, 1) NOT NULL,
        codigo  VARCHAR(20)        NOT NULL,
        nombre  NVARCHAR(80)       NOT NULL,
        activo  BIT                NOT NULL CONSTRAINT DF_categoria_activo DEFAULT (1),
        CONSTRAINT PK_categoria PRIMARY KEY CLUSTERED (id),
        CONSTRAINT UQ_categoria_codigo UNIQUE (codigo),
        CONSTRAINT UQ_categoria_nombre UNIQUE (nombre)
    );
END
GO

/* ----------------------------------------------------------------- producto */
IF OBJECT_ID(N'dbo.producto', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.producto
    (
        id            INT IDENTITY(1, 1) NOT NULL,
        sku           VARCHAR(30)        NOT NULL,
        nombre        NVARCHAR(150)      NOT NULL,
        categoria_id  INT                NOT NULL,
        precio_base   DECIMAL(12, 2)     NOT NULL,
        activo        BIT                NOT NULL CONSTRAINT DF_producto_activo DEFAULT (1),
        CONSTRAINT PK_producto PRIMARY KEY CLUSTERED (id),
        CONSTRAINT UQ_producto_sku UNIQUE (sku),
        CONSTRAINT FK_producto_categoria FOREIGN KEY (categoria_id) REFERENCES dbo.categoria (id),
        CONSTRAINT CK_producto_precio_base CHECK (precio_base > 0)
    );

    CREATE NONCLUSTERED INDEX IX_producto_categoria
        ON dbo.producto (categoria_id, activo) INCLUDE (nombre, sku);
END
GO

/* ---------------------------------------------------------------- promocion */
IF OBJECT_ID(N'dbo.promocion', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.promocion
    (
        id               INT IDENTITY(1, 1) NOT NULL,
        codigo           VARCHAR(30)        NOT NULL,
        nombre           NVARCHAR(120)      NOT NULL,
        categoria_id     INT                NOT NULL,
        tipo             VARCHAR(20)        NOT NULL,
        parametros       NVARCHAR(MAX)      NOT NULL,   -- JSON validado por tipo en dbo.fn_promocion_validar
        vigente_desde    DATE               NOT NULL,
        vigente_hasta    DATE               NOT NULL,
        activo           BIT                NOT NULL CONSTRAINT DF_promocion_activo DEFAULT (1),
        version          ROWVERSION         NOT NULL,   -- token de concurrencia optimista
        creado_en        DATETIME2(3)       NOT NULL CONSTRAINT DF_promocion_creado_en DEFAULT (SYSUTCDATETIME()),
        actualizado_por  NVARCHAR(100)      NOT NULL,
        actualizado_en   DATETIME2(3)       NOT NULL CONSTRAINT DF_promocion_actualizado_en DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT PK_promocion PRIMARY KEY CLUSTERED (id),
        CONSTRAINT UQ_promocion_codigo UNIQUE (codigo),
        CONSTRAINT FK_promocion_categoria FOREIGN KEY (categoria_id) REFERENCES dbo.categoria (id),
        CONSTRAINT CK_promocion_tipo CHECK (tipo IN ('PORCENTAJE', 'MONTO_FIJO', 'DOS_POR_UNO', 'PRECIO_ESPECIAL')),
        CONSTRAINT CK_promocion_parametros_json CHECK (ISJSON(parametros, OBJECT) = 1),
        CONSTRAINT CK_promocion_vigencia CHECK (vigente_hasta >= vigente_desde)
    );

    -- Filtros del listado: categoría / tipo / estado (activo)
    CREATE NONCLUSTERED INDEX IX_promocion_filtros
        ON dbo.promocion (categoria_id, tipo, activo)
        INCLUDE (vigente_desde, vigente_hasta, actualizado_en);

    -- Filtro por vigencia (rango de fechas)
    CREATE NONCLUSTERED INDEX IX_promocion_vigencia
        ON dbo.promocion (vigente_desde, vigente_hasta)
        INCLUDE (categoria_id, tipo, activo);

    -- Orden por defecto del listado
    CREATE NONCLUSTERED INDEX IX_promocion_actualizado_en
        ON dbo.promocion (actualizado_en DESC, id DESC);
END
GO

/* ------------------------------------------------------ promocion_historial */
IF OBJECT_ID(N'dbo.promocion_historial', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.promocion_historial
    (
        id                  BIGINT IDENTITY(1, 1) NOT NULL,
        promocion_id        INT                   NOT NULL,
        operacion           VARCHAR(10)           NOT NULL,
        valores_anteriores  NVARCHAR(MAX)         NULL,      -- NULL en la creación
        valores_nuevos      NVARCHAR(MAX)         NOT NULL,
        usuario             NVARCHAR(100)         NOT NULL,
        fecha               DATETIME2(3)          NOT NULL CONSTRAINT DF_promocion_historial_fecha DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT PK_promocion_historial PRIMARY KEY CLUSTERED (id),
        CONSTRAINT FK_promocion_historial_promocion FOREIGN KEY (promocion_id) REFERENCES dbo.promocion (id),
        CONSTRAINT CK_promocion_historial_operacion CHECK (operacion IN ('INSERT', 'UPDATE', 'DELETE')),
        CONSTRAINT CK_promocion_historial_anteriores_json CHECK (valores_anteriores IS NULL OR ISJSON(valores_anteriores) = 1),
        CONSTRAINT CK_promocion_historial_nuevos_json CHECK (ISJSON(valores_nuevos) = 1)
    );

    CREATE NONCLUSTERED INDEX IX_promocion_historial_promocion
        ON dbo.promocion_historial (promocion_id, fecha DESC, id DESC);
END
GO

/* ------------------------------------------------------ recalculo_ejecucion */
IF OBJECT_ID(N'dbo.recalculo_ejecucion', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.recalculo_ejecucion
    (
        id                    INT IDENTITY(1, 1) NOT NULL,
        estado                VARCHAR(10)        NOT NULL,
        progreso              TINYINT            NOT NULL CONSTRAINT DF_recalculo_progreso DEFAULT (0),
        iniciado_por          NVARCHAR(100)      NOT NULL,
        inicio                DATETIME2(3)       NOT NULL CONSTRAINT DF_recalculo_inicio DEFAULT (SYSUTCDATETIME()),
        fin                   DATETIME2(3)       NULL,
        productos_total       INT                NOT NULL CONSTRAINT DF_recalculo_total DEFAULT (0),
        productos_procesados  INT                NOT NULL CONSTRAINT DF_recalculo_procesados DEFAULT (0),
        mensaje               NVARCHAR(500)      NULL,
        ultimo_latido         DATETIME2(3)       NOT NULL CONSTRAINT DF_recalculo_latido DEFAULT (SYSUTCDATETIME()),
        ranura                TINYINT            NOT NULL CONSTRAINT DF_recalculo_ranura DEFAULT (1),
        CONSTRAINT PK_recalculo_ejecucion PRIMARY KEY CLUSTERED (id),
        CONSTRAINT CK_recalculo_estado CHECK (estado IN ('PENDIENTE', 'EN_CURSO', 'OK', 'ERROR')),
        CONSTRAINT CK_recalculo_progreso CHECK (progreso BETWEEN 0 AND 100),
        CONSTRAINT CK_recalculo_procesados CHECK (productos_procesados BETWEEN 0 AND productos_total),
        CONSTRAINT CK_recalculo_fin CHECK (fin IS NULL OR fin >= inicio),
        CONSTRAINT CK_recalculo_ranura CHECK (ranura = 1)
    );

    -- Garantía a nivel de motor: como máximo UNA ejecución PENDIENTE/EN_CURSO.
    -- (ranura siempre vale 1, por lo que el índice único sólo admite una fila activa.)
    CREATE UNIQUE NONCLUSTERED INDEX UX_recalculo_una_activa
        ON dbo.recalculo_ejecucion (ranura)
        WHERE estado IN ('PENDIENTE', 'EN_CURSO');

    CREATE NONCLUSTERED INDEX IX_recalculo_inicio
        ON dbo.recalculo_ejecucion (inicio DESC, id DESC);
END
GO
