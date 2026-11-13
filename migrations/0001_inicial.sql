-- Mismas tablas y columnas que el SQLite (versión 8) de la APK, más tres columnas de sincronización:
--   actualizado  momento del cambio en el dispositivo (ms desde 1970); gana el más reciente
--   borrado      1 = eliminado (se conserva la fila para que el borrado llegue a los demás)
--   version      número que asigna el servidor; cada dispositivo pide "lo que haya después de N"
-- Sin claves foráneas: las filas llegan en cualquier orden y los borrados son marcas.

CREATE TABLE contador (
  id     INTEGER PRIMARY KEY CHECK (id = 1),
  valor  INTEGER NOT NULL
);
INSERT INTO contador (id, valor) VALUES (1, 0);

CREATE TABLE productos (
  id                     TEXT PRIMARY KEY NOT NULL,
  marca                  TEXT NOT NULL,
  nombre                 TEXT NOT NULL,
  categoria              TEXT NOT NULL,
  ean                    TEXT,
  tono                   TEXT,
  pao_meses              INTEGER,
  foto                   TEXT,
  color_tono             TEXT,
  ingredientes           TEXT,
  analisis_ingredientes  TEXT,
  actualizado            INTEGER NOT NULL,
  borrado                INTEGER NOT NULL DEFAULT 0,
  version                INTEGER NOT NULL
);
CREATE INDEX ix_productos_version ON productos (version);

CREATE TABLE unidades (
  id                    TEXT PRIMARY KEY NOT NULL,
  producto_id           TEXT NOT NULL,
  fecha_compra          TEXT,
  fecha_apertura        TEXT,
  caducidad_fabricante  TEXT,
  fecha_terminado       TEXT,
  actualizado           INTEGER NOT NULL,
  borrado               INTEGER NOT NULL DEFAULT 0,
  version               INTEGER NOT NULL
);
CREATE INDEX ix_unidades_version ON unidades (version);

CREATE TABLE compra (
  id           TEXT PRIMARY KEY NOT NULL,
  descripcion  TEXT NOT NULL,
  producto_id  TEXT,
  nota         TEXT,
  creado_el    TEXT NOT NULL,
  comprado_el  TEXT,
  actualizado  INTEGER NOT NULL,
  borrado      INTEGER NOT NULL DEFAULT 0,
  version      INTEGER NOT NULL
);
CREATE INDEX ix_compra_version ON compra (version);

-- Ajustes compartidos (avisos, ingredientes que se evitan...). Clave → JSON.
CREATE TABLE ajustes (
  id           TEXT PRIMARY KEY NOT NULL,
  valor        TEXT NOT NULL,
  actualizado  INTEGER NOT NULL,
  borrado      INTEGER NOT NULL DEFAULT 0,
  version      INTEGER NOT NULL
);
CREATE INDEX ix_ajustes_version ON ajustes (version);

-- Fotos de los productos, comprimidas (~150 KB). El nombre es el que guarda productos.foto.
-- No van en la sincronización: cada dispositivo las sube y las descarga por nombre cuando las necesita.
CREATE TABLE fotos (
  nombre  TEXT PRIMARY KEY NOT NULL,
  tipo    TEXT NOT NULL,
  datos   BLOB NOT NULL,
  creada  INTEGER NOT NULL
);
