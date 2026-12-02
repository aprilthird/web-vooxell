# Vooxell Promos: gestión de promociones y recálculo de precios

Monorepo con una aplicación **Next.js 16 (App Router)** sobre **SQL Server 2022** y un kit de
componentes propio (`@vooxell/ui-kit`) compilado con **Vite en modo librería**.

```
web-vooxell/
├── apps/web/            # Next.js 16 + React 19 + TypeScript strict
├── packages/ui-kit/     # Kit de componentes (Vite lib mode) consumido como paquete de workspace
├── database/            # Scripts SQL: tablas, procedimientos, seguridad, datos de prueba
├── docker-compose.yml   # SQL Server + inicialización de BD + app
└── .env.example
```

## Entorno usado

| Herramienta    | Versión                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------ |
| Sistema        | Windows 10 Pro 22H2 (build 19045), x64                                                     |
| Node.js        | 22.17.1 (requiere >= 22.12)                                                                |
| npm            | 11.6.0                                                                                     |
| SQL Server     | 2022 Developer RTM-CU28 (16.0.4325.4), imagen `mcr.microsoft.com/mssql/server:2022-latest` |
| Docker Desktop | 28.3.2 / Compose v2.38.2                                                                   |
| Next.js        | 16.4.6 · React 19.3.1 · TypeScript 5.9 (strict)                                            |

---

## Cómo levantar el proyecto

### Opción A: todo con Docker (BD + app, un solo comando)

```bash
cp .env.example .env          # en PowerShell: Copy-Item .env.example .env
docker compose up -d --build
```

- `db`: SQL Server 2022 (puerto `1433`).
- `db-init`: contenedor efímero que ejecuta `database/*.sql` en orden y termina.
- `app`: la aplicación en **http://localhost:3000** (espera a que `db-init` termine bien).

La primera vez tarda unos minutos (descarga de imágenes y build). Para ver el avance usa
`docker compose logs -f db-init app`.

### Opción B: BD en Docker y app en modo desarrollo (recomendada para revisar código)

```bash
cp .env.example .env
docker compose up -d db db-init     # o: npm run db:up
npm install
npm run dev                         # compila el ui-kit y levanta Next en http://localhost:3000
```

`npm run dev` compila primero `packages/ui-kit` (la app consume `dist/`, no los fuentes).
La app lee el mismo `.env` de la raíz (lo carga `apps/web/next.config.ts`).

### Opción C: SQL Server propio (sin Docker)

Ejecuta los scripts en orden con `sqlcmd` (o en SSMS; el 04 requiere **modo SQLCMD**):

```bash
sqlcmd -S localhost -U sa -P "<pwd>" -C -I -i database/00_base_datos.sql
sqlcmd -S localhost -U sa -P "<pwd>" -C -I -i database/01_tablas.sql
sqlcmd -S localhost -U sa -P "<pwd>" -C -I -i database/02_funciones_y_procedimientos.sql
sqlcmd -S localhost -U sa -P "<pwd>" -C -I -i database/03_seguridad.sql
sqlcmd -S localhost -U sa -P "<pwd>" -C -I -i database/04_usuario_app.sql -v APP_DB_USER="vooxell_app" APP_DB_PASSWORD="<pwd-app>"
sqlcmd -S localhost -U sa -P "<pwd>" -C -I -i database/05_datos_prueba.sql
```

Todos los scripts son **idempotentes** (`IF NOT EXISTS` / `CREATE OR ALTER`): se pueden
re-ejecutar sin duplicar datos.

### Scripts útiles

| Comando                      | Qué hace                                                     |
| ---------------------------- | ------------------------------------------------------------ |
| `npm run dev`                | Compila el kit y levanta Next en desarrollo                  |
| `npm run build` / `build:qa` | Build de producción (ambiente `local` o `qa`)                |
| `npm test`                   | Tests (Vitest) del kit y de la app                           |
| `npm run test:e2e`           | Pruebas end-to-end con Playwright (requiere la BD levantada) |
| `npm run lint` / `typecheck` | ESLint (flat config) y TypeScript en todos los workspaces    |
| `npm run format`             | Prettier                                                     |
| `npm run db:reset`           | Borra el volumen y recrea la BD desde los scripts            |
| `npm run kit:pack`           | Genera el `.tgz` del kit con `npm pack` en `dist-packages/`  |

### Variables de entorno

Ver [.env.example](.env.example). Las credenciales viven **sólo** en el servidor:
`src/server/env.ts` las valida con zod e importa `server-only`, así que el build falla si un
componente cliente intentara importarlas. `APP_USER` es el usuario fijo que se registra en la
auditoría (no hay autenticación). Para probar el recálculo más rápido puedes bajar
`RECALCULATION_DURATION_MS` o forzar errores con `RECALCULATION_FAILURE_RATE=1`.

---

## Qué incluye (requisitos → implementación)

| Requisito                                                                        | Dónde                                                                                              |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Listado con filtros (categoría, tipo, estado, vigencia) y paginación en servidor | `usp_promocion_listar` (OFFSET/FETCH + total) · `app/promotions/page.tsx`                          |
| Crear/editar con formulario validado y parámetros por tipo                       | `components/form/PromotionForm.tsx` · `lib/promotion-schema.ts`                                    |
| Control de concurrencia                                                          | `promocion.version ROWVERSION` · `usp_promocion_actualizar` · `ConflictPanel.tsx`                  |
| Auditoría transaccional + historial en pantalla                                  | `usp_promocion_crear/actualizar` · `promocion_historial` · `promotions/[id]/ChangeHistory.tsx`     |
| Lanzar recálculo (botón + confirmación, devuelve id sin esperar)                 | `POST /api/recalculations` (202 + `after()`) · `server/recalculation/simulator.ts`                 |
| Monitoreo casi en tiempo real, bloqueo de ejecuciones simultáneas, historial     | `GET /api/recalculations/[id]/events` (SSE) · `UX_recalculo_una_activa` · `recalculation/page.tsx` |
| Kit como paquete aparte                                                          | `packages/ui-kit` (Button, StatusBadge, DataTable genérico, ProgressBar, iconos SVGR)              |
| Seguridad, accesibilidad, standalone y ambientes                                 | ver "Decisiones técnicas"                                                                          |
| Extras                                                                           | Vitest (kit + app) · Playwright e2e · Dockerfile + compose de un comando · SVGR                    |

---

## Decisiones técnicas principales

### Convención de idioma

- **Capa SQL en español:** tablas, columnas, procedimientos, parámetros (`@vigente_desde`), las
  claves del JSON `parametros` (`porcentaje`, `compraMinima`…) y los códigos guardados
  (`PORCENTAJE`, `VIGENTE`, `EN_CURSO`).
- **Código de la aplicación en inglés:** archivos, componentes, funciones, tipos, clases CSS,
  comentarios, rutas (`/promotions`, `/recalculation`, `/api/recalculations`), parámetros de URL,
  claves de los JSON de la API (`status`, `progress`, `code`, `message`) y pruebas.
- **El puente** son los repositorios (`src/server/repositories/`): traducen filas y JSON de SQL
  al dominio en inglés (`promotion-mappers.ts`, con pruebas propias). Los códigos de la BD se
  usan tal cual como identificadores opacos, sin traducir, para no tener dos vocabularios del mismo dato.
- **Textos visibles para el usuario en español** (etiquetas, validaciones, mensajes de la API
  que se muestran en pantalla).

### Base de datos

- **Todo acceso pasa por procedimientos almacenados.** La app se conecta con el login
  `vooxell_app`, que pertenece al rol `rol_app_promociones` y sólo tiene `GRANT EXECUTE ON
SCHEMA::dbo`. No puede leer ni escribir tablas directamente, así que es imposible saltarse la
  auditoría desde la app.
- **Tablas extra justificadas:** `categoria` (la promoción aplica sobre una categoría; FK en lugar
  de texto libre) y `producto` (2x1 necesita un producto real de esa categoría y el recálculo
  reporta "N de M productos").
- **Columnas extra:** `promocion.creado_en`; en `recalculo_ejecucion`: `productos_total`,
  `ultimo_latido` (detecta procesos huérfanos) y `ranura` (ver más abajo).
- **Parámetros en JSON** (`NVARCHAR(MAX)` + `CHECK (ISJSON(parametros, OBJECT) = 1)`), validados
  por tipo en `dbo.fn_promocion_validar` con `JSON_VALUE` como última línea de defensa: las
  reglas de zod se repiten en la BD porque la BD no confía en el cliente.
- **Paginación:** un único SP devuelve dos result sets (total y página). El filtro vive en una
  TVF en línea (`fn_promocion_filtrar`) para no duplicar el `WHERE`. `OPTION (RECOMPILE)` evita
  un mal plan por _parameter sniffing_ con filtros opcionales `(@x IS NULL OR col = @x)`.
  La búsqueda escapa los comodines de `LIKE`.
- **"Hoy" para la vigencia** lo envía la app en su zona horaria (`@hoy`), porque el contenedor
  de SQL Server corre en UTC.
- **`READ_COMMITTED_SNAPSHOT ON`:** el monitoreo (lecturas cada segundo) no se bloquea con las
  escrituras del proceso ni con las ediciones.

### Concurrencia optimista (requisito 3)

1. El formulario guarda la `version` (rowversion) que leyó.
2. `usp_promocion_actualizar` toma la fila con `UPDLOCK, HOLDLOCK`, compara la versión y, si
   cambió, lanza `THROW 51409`. El `UPDATE ... WHERE version = @version` es una segunda barrera.
3. La Server Action captura el error, lee la versión actual y la devuelve. La UI muestra una
   **tabla comparativa** (tu versión / versión guardada, con quién y cuándo la modificó) y la
   persona decide: descartar sus cambios o conservarlos (rebasando sobre la nueva versión) y
   guardar de nuevo. Nunca se sobrescribe en silencio.
4. Si se guarda sin cambios reales, el SP hace `ROLLBACK`: no consume versión ni ensucia el historial.

### Auditoría (requisito 4)

`usp_promocion_crear` y `usp_promocion_actualizar` escriben `promocion_historial` en la **misma
transacción** (`SET XACT_ABORT ON` + `TRY/CATCH` con `ROLLBACK`). Se guardan instantáneas JSON de
antes y después (`fn_promocion_snapshot`), y la pantalla de detalle muestra el diff legible por
campo.

### Ejecución asíncrona del recálculo (requisitos 5 y 6)

- `POST /api/recalculations` llama a `usp_recalculo_iniciar`, que crea la ejecución en `PENDIENTE` y
  responde **202 Accepted** con el id. El trabajo se agenda con `after()` de Next.js, que corre
  después de enviar la respuesta, así que la petición no espera los 60 s.
- El **simulador** (`server/recalculation/simulator.ts`) avanza en 60 pasos de ~1 s, reporta progreso
  y latido en la BD y decide al inicio, con probabilidad 0,2, si fallará y en qué paso. Sus
  dependencias (repositorio, reloj, azar) se inyectan para testearlo sin esperar ni usar SQL Server.
- **La BD es la fuente de verdad del estado**, no la memoria del proceso. Por eso el monitoreo
  funciona con varias instancias, al recargar la página o desde otra pestaña.
- **Monitoreo por SSE** (`/api/recalculations/[id]/events`): el stream consulta la BD cada segundo,
  emite `progress` sólo cuando hay cambios, `done` al terminar y comentarios `ping` como
  keep-alive. El cliente usa `EventSource` (reconexión automática) y lo cierra en `done`.
- **Una sola ejecución a la vez**, con tres capas:
  1. UI: el botón se deshabilita y explica por qué.
  2. `sp_getapplock` serializa los inicios simultáneos.
  3. Índice único filtrado `UX_recalculo_una_activa ON (ranura) WHERE estado IN ('PENDIENTE','EN_CURSO')`
     garantiza a nivel de motor que no puede haber dos activas. Si la app lo intenta, responde `409`.
- **Ejecuciones huérfanas:** si el servidor se reinicia a mitad de proceso, el latido deja de
  actualizarse y `usp_recalculo_marcar_huerfanas` la pasa a `ERROR` tras 30 s. Así nunca queda
  bloqueado para siempre.

### Kit de componentes (`packages/ui-kit`)

- Vite en **modo librería** (`build.lib`, formato ES) y CSS Modules en SCSS, emitidos en un
  `dist/styles.css`. Declaraciones `.d.ts` generadas con `tsc`.
- `react`, `react-dom` y `react/jsx-runtime` son **externos** (`peerDependencies`). La app aporta
  su copia, sin React duplicado.
- `exports` con `types` + `import` y `./styles.css`. La app lo consume como **paquete del
  workspace** (`"@vooxell/ui-kit": "0.1.0"` resuelto a `dist/`), nunca importa `src/`.
  `npm run kit:pack` genera el `.tgz` alternativo.
- `DataTable<T>` es genérico: `accessor` sólo acepta claves de `T` y `cell` recibe la fila tipada.
- Los componentes no usan hooks, así que se renderizan también en Server Components. Para que un
  `<Link>` se vea como botón sin dejar de ser enlace se exporta `buttonClassName()`.
- Iconos SVG convertidos a componentes con **SVGR** (`vite-plugin-svgr`).

### Frontend

- **Server Components** para leer (listado, detalle, historial) y **Server Actions** para
  crear/editar (revalidan todo con el mismo esquema zod: son endpoints públicos). Route handlers
  para el recálculo, que lo pide la consigna.
- Los filtros viven en la **URL** (`<Form>` GET de Next): son compartibles, funcionan sin
  JavaScript y se validan con zod (`.catch()`), así que una URL manipulada no rompe la página.
- **react-hook-form + zod** con una unión discriminada por `tipo`. Al cambiar el tipo se reinician
  los parámetros. La regla "fin ≥ inicio" usa `refine` con `when`, así que se muestra aunque haya
  otros errores.

### Accesibilidad

- Todos los campos tienen `<label>`. Los errores se asocian con `aria-describedby` y
  `aria-invalid`, y al fallar el envío el foco va al primer campo inválido.
- Navegación completa con teclado: enlace "Saltar al contenido", foco visible y `<dialog>` nativo
  (`showModal`: atrapa el foco, cierra con Esc y devuelve el foco al botón).
- **Estado del proceso con `aria-live="polite"`**, anunciado en hitos (cambio de estado y cada 25%)
  para no saturar al lector con un anuncio por segundo. Barra con `role="progressbar"` y
  `aria-valuenow`.
- El color nunca es la única señal: los badges siempre llevan texto. Respeta
  `prefers-reduced-motion` y tiene modo oscuro.

### Configuración por ambiente y despliegue

- `next.config.ts`: `output: 'standalone'`, `outputFileTracingRoot` en la raíz del monorepo,
  cabeceras de seguridad y ajustes de build por `APP_ENV` (`local` | `qa` | `production`).
- `src/config/environments.ts`: configuración de **runtime** no secreta por ambiente (tamaño del
  pool, intervalo de monitoreo, umbral de huérfanas, detalle de errores, página por defecto).
- Scripts `build`, `build:qa` y `build:prod`. `Dockerfile` multi-stage que corre como usuario no
  root y trae healthcheck en `/api/health`.

---

## Qué quedó pendiente

- Pruebas de integración de los SP con un SQL Server efímero (tSQLt o Testcontainers) y
  e2e del camino de error del recálculo (hoy cubierto por tests unitarios del simulador).
- Storybook para el kit (opcional en la consigna).
- El recálculo es simulado: no aplica las promociones sobre los precios reales.
- Eliminación/desactivación masiva y orden configurable de columnas en el listado.

## Qué haría distinto para producción

- **Cola de trabajos real** (Azure Service Bus, SQS o BullMQ) con un _worker_ separado en lugar de
  `after()` en el proceso web. `after()` funciona en un servidor Node propio, pero en serverless
  el trabajo queda atado al timeout de la función.
- Autenticación real (Entra ID / OIDC) y que el usuario de auditoría salga de la sesión.
- Secretos en un vault (Azure Key Vault), conexión con identidad administrada y certificado TLS
  válido (`DB_TRUST_SERVER_CERTIFICATE=false`).
- Migraciones versionadas (DbUp, Flyway o proyecto SQL/DACPAC) en vez de scripts idempotentes.
- Observabilidad (OpenTelemetry, logs estructurados), rate limiting en el endpoint de recálculo y
  CI con lint + typecheck + tests + build de imagen.
- Publicar el kit en un registry privado con versionado semántico (Changesets).

## Uso de IA

Usé **Claude Code (Anthropic)** como asistente para generar el esqueleto, escribir código,
revisar y documentar. Revisé, ejecuté y validé todas las partes y puedo explicarlas y
modificarlas.

## Pruebas

- **Unitarias (Vitest, 38):** componentes del kit, esquema zod (reglas por tipo y fechas), mapeo SQL ↔ dominio,
  simulador del recálculo (OK, fallo, interrupción, duración y tasa de fallos ~20%), filtros
  de URL, diff del historial y formato determinista de fechas.
- **End-to-end (Playwright, 6):** filtros del listado, validación del formulario y cambio de
  parámetros por tipo, creación con registro en el historial, **conflicto de concurrencia
  con dos usuarios simultáneos**, recálculo completo (botón deshabilitado, 409 en paralelo,
  progreso, aria-live, historial) y uso con teclado (saltar contenido, diálogo con Esc).
  Playwright levanta su propio servidor en el puerto 3100 con el recálculo acortado a 8 s.

```bash
npm test             # unitarias
npm run test:e2e     # e2e (primera vez: cd apps/web && npx playwright install chromium)
```
