/* =============================================================================
   05 - Datos de prueba FICTICIOS (idempotente: sólo carga si no hay promociones)
   - Las promociones se crean/editan a través de los procedimientos almacenados,
     de modo que el historial de auditoría queda poblado igual que en uso real.
   - Las fechas son relativas a hoy para que siempre existan promociones
     vigentes, próximas y vencidas.
============================================================================= */
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
GO
USE VooxellPromos;
GO

IF EXISTS (SELECT 1 FROM dbo.promocion)
BEGIN
    PRINT N'Datos de prueba ya cargados. Se omite.';
    RETURN;
END

PRINT N'Cargando categorías...';
INSERT INTO dbo.categoria (codigo, nombre)
VALUES ('ELEC', N'Electrónica'),
       ('HOGAR', N'Hogar y cocina'),
       ('JUG', N'Juguetería'),
       ('MODA', N'Moda'),
       ('ALIM', N'Alimentos'),
       ('DEP', N'Deportes'),
       ('BELL', N'Belleza'),
       ('LIB', N'Librería');

PRINT N'Cargando productos...';
INSERT INTO dbo.producto (sku, nombre, categoria_id, precio_base)
SELECT v.sku, v.nombre, c.id, v.precio
FROM (VALUES
    ('ELEC-001', N'Audífonos inalámbricos Nubra X2', 'ELEC', 59990),
    ('ELEC-002', N'Parlante portátil Orbe Mini', 'ELEC', 34990),
    ('ELEC-003', N'Smartwatch Kairo Fit', 'ELEC', 89990),
    ('ELEC-004', N'Teclado mecánico Tecla 87', 'ELEC', 49990),
    ('ELEC-005', N'Mouse ergonómico Pulso', 'ELEC', 19990),
    ('ELEC-006', N'Monitor 27" Lumen QHD', 'ELEC', 229990),
    ('HOGAR-001', N'Sartén antiadherente 28 cm Brasa', 'HOGAR', 24990),
    ('HOGAR-002', N'Juego de cuchillos Filo 6 piezas', 'HOGAR', 39990),
    ('HOGAR-003', N'Hervidor eléctrico Vapor 1.7 L', 'HOGAR', 21990),
    ('HOGAR-004', N'Set de toallas Nimbo', 'HOGAR', 18990),
    ('HOGAR-005', N'Lámpara de escritorio Halo', 'HOGAR', 15990),
    ('HOGAR-006', N'Cafetera de émbolo Aroma', 'HOGAR', 12990),
    ('JUG-001', N'Bloques de construcción Torre 500 pzs', 'JUG', 29990),
    ('JUG-002', N'Peluche oso Copito', 'JUG', 9990),
    ('JUG-003', N'Auto a control remoto Rayo', 'JUG', 34990),
    ('JUG-004', N'Rompecabezas Mapa del Mundo 1000', 'JUG', 14990),
    ('JUG-005', N'Juego de mesa Isla Perdida', 'JUG', 24990),
    ('JUG-006', N'Set de pintura Arcoíris', 'JUG', 11990),
    ('MODA-001', N'Polera algodón orgánico Brisa', 'MODA', 12990),
    ('MODA-002', N'Jeans corte recto Índigo', 'MODA', 29990),
    ('MODA-003', N'Chaqueta cortaviento Sur', 'MODA', 49990),
    ('MODA-004', N'Zapatillas urbanas Paso', 'MODA', 44990),
    ('MODA-005', N'Mochila Ruta 20 L', 'MODA', 27990),
    ('MODA-006', N'Bufanda tejida Lana Fina', 'MODA', 9990),
    ('ALIM-001', N'Café de grano tostado 1 kg', 'ALIM', 15990),
    ('ALIM-002', N'Aceite de oliva extra virgen 1 L', 'ALIM', 9990),
    ('ALIM-003', N'Pack barras de cereal x12', 'ALIM', 5990),
    ('ALIM-004', N'Té verde orgánico 50 bolsitas', 'ALIM', 4990),
    ('ALIM-005', N'Chocolate amargo 70% 100 g', 'ALIM', 2990),
    ('ALIM-006', N'Miel de ulmo 500 g', 'ALIM', 7990),
    ('DEP-001', N'Balón de fútbol Pampa N°5', 'DEP', 19990),
    ('DEP-002', N'Mat de yoga Equilibrio', 'DEP', 22990),
    ('DEP-003', N'Mancuernas ajustables 20 kg', 'DEP', 69990),
    ('DEP-004', N'Botella térmica Cumbre 750 ml', 'DEP', 14990),
    ('DEP-005', N'Bicicleta estática Giro', 'DEP', 249990),
    ('DEP-006', N'Cuerda para saltar Pulso', 'DEP', 6990),
    ('BELL-001', N'Crema hidratante Aloe 200 ml', 'BELL', 8990),
    ('BELL-002', N'Shampoo sólido Romero', 'BELL', 6990),
    ('BELL-003', N'Perfume Brisa Marina 50 ml', 'BELL', 39990),
    ('BELL-004', N'Set de brochas de maquillaje', 'BELL', 17990),
    ('BELL-005', N'Protector solar FPS 50', 'BELL', 12990),
    ('BELL-006', N'Secador de pelo Ciclón', 'BELL', 32990),
    ('LIB-001', N'Cuaderno universitario 100 hojas', 'LIB', 2490),
    ('LIB-002', N'Set de lápices de colores x24', 'LIB', 5990),
    ('LIB-003', N'Novela "El faro del sur"', 'LIB', 14990),
    ('LIB-004', N'Agenda 2027 tapa dura', 'LIB', 11990),
    ('LIB-005', N'Calculadora científica Delta', 'LIB', 19990),
    ('LIB-006', N'Mochila escolar Trazo', 'LIB', 24990)
) AS v (sku, nombre, categoria_codigo, precio)
INNER JOIN dbo.categoria AS c ON c.codigo = v.categoria_codigo;

PRINT N'Cargando promociones (vía usp_promocion_crear para generar historial)...';

DECLARE @campanas TABLE (n INT PRIMARY KEY, nombre NVARCHAR(60));
INSERT INTO @campanas VALUES
    (0, N'Cyber Week'), (1, N'Vuelta a clases'), (2, N'Black Friday'),
    (3, N'Liquidación de verano'), (4, N'Aniversario'), (5, N'Fiestas de fin de año'),
    (6, N'Semana del hogar'), (7, N'Invierno'), (8, N'Día del niño'), (9, N'Mes del deporte');

DECLARE @i INT = 1,
        @total INT = 42,
        @hoy DATE = CAST(SYSDATETIME() AS DATE),
        @categoria_id INT, @categoria_nombre NVARCHAR(80),
        @tipo VARCHAR(20), @parametros NVARCHAR(MAX),
        @desde DATE, @hasta DATE, @activo BIT,
        @codigo VARCHAR(30), @nombre NVARCHAR(120),
        @producto_id INT, @campana NVARCHAR(60),
        @usuario NVARCHAR(100);

-- La tabla variable descarta el result set que devuelve el procedimiento.
DECLARE @descartar TABLE (
    id INT, codigo VARCHAR(30), nombre NVARCHAR(120), categoria_id INT, categoria_nombre NVARCHAR(80),
    tipo VARCHAR(20), parametros NVARCHAR(MAX), producto_nombre NVARCHAR(150), vigente_desde DATE, vigente_hasta DATE, activo BIT,
    version BINARY(8), creado_en DATETIME2(3), actualizado_por NVARCHAR(100), actualizado_en DATETIME2(3),
    vigencia VARCHAR(10));

WHILE @i <= @total
BEGIN
    SELECT @categoria_id = id, @categoria_nombre = nombre
    FROM dbo.categoria
    ORDER BY id OFFSET ((@i - 1) % 8) ROWS FETCH NEXT 1 ROWS ONLY;

    SELECT @campana = nombre FROM @campanas WHERE n = (@i * 7) % 10;

    SET @tipo = CASE @i % 4 WHEN 1 THEN 'PORCENTAJE' WHEN 2 THEN 'MONTO_FIJO'
                            WHEN 3 THEN 'DOS_POR_UNO' ELSE 'PRECIO_ESPECIAL' END;

    SELECT @producto_id = id
    FROM dbo.producto
    WHERE categoria_id = @categoria_id
    ORDER BY id OFFSET (@i % 6) ROWS FETCH NEXT 1 ROWS ONLY;

    SET @parametros = CASE @tipo
        WHEN 'PORCENTAJE' THEN
            CASE WHEN @i % 3 = 0
                 THEN CONCAT(N'{"porcentaje":', 5 + (@i * 7) % 60, N'}')
                 ELSE CONCAT(N'{"porcentaje":', 5 + (@i * 7) % 60, N',"tope":', 5000 + (@i % 5) * 5000, N'}') END
        WHEN 'MONTO_FIJO' THEN CONCAT(N'{"monto":', 2000 + (@i % 6) * 1000, N',"compraMinima":', 20000 + (@i % 4) * 10000, N'}')
        WHEN 'DOS_POR_UNO' THEN CONCAT(N'{"productoId":', @producto_id, N'}')
        ELSE CONCAT(N'{"precio":', 4990 + (@i % 8) * 2000, N'}')
    END;

    -- Distribución de vigencias (módulo 7, coprimo con los 4 tipos => todas las combinaciones
    -- tipo x vigencia existen): ~57% vigentes, ~29% próximas, ~14% vencidas
    IF @i % 7 IN (0, 1, 2, 3)
    BEGIN
        SET @desde = DATEADD(DAY, -((@i * 3) % 20) - 1, @hoy);
        SET @hasta = DATEADD(DAY, 5 + (@i * 5) % 40, @hoy);
    END
    ELSE IF @i % 7 IN (4, 5)
    BEGIN
        SET @desde = DATEADD(DAY, 3 + (@i % 25), @hoy);
        SET @hasta = DATEADD(DAY, 20 + (@i % 25), @hoy);
    END
    ELSE
    BEGIN
        SET @desde = DATEADD(DAY, -60 - (@i % 30), @hoy);
        SET @hasta = DATEADD(DAY, -2 - (@i % 20), @hoy);
    END

    SET @activo = CASE WHEN @i % 9 = 0 THEN 0 ELSE 1 END;
    SET @codigo = CONCAT('PROMO-', RIGHT(CONCAT('000', @i), 3));
    SET @nombre = CONCAT(@campana, N' · ', @categoria_nombre);
    SET @usuario = CASE WHEN @i % 2 = 0 THEN N'carla.mendez@vooxell.test' ELSE N'diego.soto@vooxell.test' END;

    INSERT INTO @descartar
    EXEC dbo.usp_promocion_crear
         @codigo = @codigo, @nombre = @nombre, @categoria_id = @categoria_id, @tipo = @tipo,
         @parametros = @parametros, @vigente_desde = @desde, @vigente_hasta = @hasta,
         @activo = @activo, @usuario = @usuario;

    SET @i += 1;
END

PRINT N'Generando ediciones de ejemplo (historial UPDATE)...';
DECLARE @id INT, @version BINARY(8), @rec_codigo VARCHAR(30), @rec_nombre NVARCHAR(120),
        @rec_categoria INT, @rec_tipo VARCHAR(20), @rec_parametros NVARCHAR(MAX),
        @rec_desde DATE, @rec_hasta DATE, @rec_activo BIT;

DECLARE editar CURSOR LOCAL FAST_FORWARD FOR
    SELECT TOP (6) id FROM dbo.promocion WHERE tipo IN ('PORCENTAJE', 'PRECIO_ESPECIAL') ORDER BY id;
OPEN editar;
FETCH NEXT FROM editar INTO @id;
WHILE @@FETCH_STATUS = 0
BEGIN
    SELECT @version = version, @rec_codigo = codigo, @rec_nombre = nombre, @rec_categoria = categoria_id,
           @rec_tipo = tipo, @rec_parametros = parametros, @rec_desde = vigente_desde,
           @rec_hasta = DATEADD(DAY, 7, vigente_hasta), @rec_activo = activo
    FROM dbo.promocion WHERE id = @id;

    SET @rec_parametros = CASE @rec_tipo
        WHEN 'PORCENTAJE' THEN JSON_MODIFY(@rec_parametros, '$.porcentaje',
                                 CAST(JSON_VALUE(@rec_parametros, '$.porcentaje') AS INT) + 5)
        ELSE JSON_MODIFY(@rec_parametros, '$.precio',
                                 CAST(JSON_VALUE(@rec_parametros, '$.precio') AS INT) - 1000)
    END;

    INSERT INTO @descartar
    EXEC dbo.usp_promocion_actualizar
         @id = @id, @version = @version, @codigo = @rec_codigo, @nombre = @rec_nombre,
         @categoria_id = @rec_categoria, @tipo = @rec_tipo, @parametros = @rec_parametros,
         @vigente_desde = @rec_desde, @vigente_hasta = @rec_hasta,
         @activo = @rec_activo, @usuario = N'supervisora.ana@vooxell.test';

    FETCH NEXT FROM editar INTO @id;
END
CLOSE editar;
DEALLOCATE editar;

PRINT N'Cargando ejecuciones de recálculo anteriores...';
DECLARE @productos INT = (SELECT COUNT(*) FROM dbo.producto WHERE activo = 1);
DECLARE @ahora DATETIME2(3) = SYSUTCDATETIME();

INSERT INTO dbo.recalculo_ejecucion
    (estado, progreso, iniciado_por, inicio, fin, productos_total, productos_procesados, mensaje, ultimo_latido)
VALUES
    ('OK',    100, N'diego.soto@vooxell.test',   DATEADD(MINUTE, -4321, @ahora), DATEADD(MINUTE, -4320, @ahora),
     @productos, @productos, CONCAT(N'Recálculo completado: ', @productos, N' productos actualizados.'), DATEADD(MINUTE, -4320, @ahora)),
    ('ERROR',  37, N'carla.mendez@vooxell.test', DATEADD(MINUTE, -2881, @ahora), DATEADD(MINUTE, -2880, @ahora),
     @productos, @productos * 37 / 100, N'Error simulado: timeout al consultar el servicio de precios externo.', DATEADD(MINUTE, -2880, @ahora)),
    ('OK',    100, N'carla.mendez@vooxell.test', DATEADD(MINUTE, -1441, @ahora), DATEADD(MINUTE, -1440, @ahora),
     @productos, @productos, CONCAT(N'Recálculo completado: ', @productos, N' productos actualizados.'), DATEADD(MINUTE, -1440, @ahora));

PRINT N'Datos de prueba cargados correctamente.';
GO
