-- DRESSY · Proyecto final: tablas de seguridad
-- Ejecutar en phpMyAdmin sobre dressy_db (local y en alwaysdata).
SET NAMES utf8mb4;

-- Límite de solicitudes por IP / usuario (rate limiting). La clave es un hash, no se guarda la IP.
CREATE TABLE IF NOT EXISTS limites (
  clave       CHAR(64) PRIMARY KEY,
  conteo      INT NOT NULL DEFAULT 1,
  ventana_fin DATETIME NOT NULL,
  INDEX idx_limites_fin (ventana_fin)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Bitácora de eventos de seguridad (auditoría)
CREATE TABLE IF NOT EXISTS bitacora (
  id_evento  BIGINT AUTO_INCREMENT PRIMARY KEY,
  id_usuario INT NULL,
  evento     VARCHAR(40) NOT NULL,
  detalle    VARCHAR(255) NOT NULL DEFAULT '',
  ip_hash    CHAR(64) NOT NULL,
  fecha      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_bitacora_fecha (fecha),
  INDEX idx_bitacora_evento (evento)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ------------------------------------------------------------
-- Usuario de base de datos con privilegios mínimos (solo XAMPP / servidor propio).
-- La API se conecta con este usuario: puede leer y escribir datos, pero NO puede
-- borrar ni modificar tablas (DROP, ALTER, CREATE, TRUNCATE). Aunque alguien lograra
-- inyectar SQL, no podría destruir la base.
-- Cambia la contraseña y ponla en config/claves.php (DB_USER / DB_PASS).
-- ------------------------------------------------------------
-- CREATE USER IF NOT EXISTS 'dressy_app'@'localhost' IDENTIFIED BY 'Cambia-Esta-Clave-2026!';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON dressy_db.* TO 'dressy_app'@'localhost';
-- FLUSH PRIVILEGES;
