-- DRESSY · Tablas base de cuentas (Sprint 1/2). Referencia del esquema completo.
SET NAMES utf8mb4;
CREATE TABLE IF NOT EXISTS usuarios (
  id_usuario        INT AUTO_INCREMENT PRIMARY KEY,
  nombre            VARCHAR(100) NOT NULL,
  correo            VARCHAR(150) NOT NULL UNIQUE,
  telefono          VARCHAR(10) NULL,
  contrasena_hash   VARCHAR(255) NOT NULL,
  rol               ENUM('cliente','empleado') NOT NULL DEFAULT 'cliente',
  acepto_aviso      TINYINT(1) NOT NULL DEFAULT 0,
  fecha_aceptacion  DATETIME NULL,
  version_aviso     VARCHAR(10) NULL,
  fecha_registro    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  intentos_fallidos INT NOT NULL DEFAULT 0,
  bloqueado_hasta   DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sesiones (
  id_sesion  INT AUTO_INCREMENT PRIMARY KEY,
  id_usuario INT NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expira     DATETIME NOT NULL,
  CONSTRAINT fk_ses_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
