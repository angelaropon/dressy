-- DRESSY · Entrega 8 (Sprint 3 y 4): catálogo, variantes y apartados
-- Ejecutar en phpMyAdmin o Workbench sobre la base dressy_db (ya existente).

USE dressy_db;
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS categorias (
  id_categoria INT AUTO_INCREMENT PRIMARY KEY,
  nombre       VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS productos (
  id_producto    INT AUTO_INCREMENT PRIMARY KEY,
  id_categoria   INT NOT NULL,
  nombre         VARCHAR(120) NOT NULL,
  descripcion    VARCHAR(600) NOT NULL DEFAULT '',
  precio         DECIMAL(10,2) NOT NULL,
  imagen_url     VARCHAR(400) NULL,
  activo         TINYINT(1) NOT NULL DEFAULT 1,
  fecha_alta     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_prod_cat FOREIGN KEY (id_categoria) REFERENCES categorias(id_categoria)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS variantes (
  id_variante  INT AUTO_INCREMENT PRIMARY KEY,
  id_producto  INT NOT NULL,
  talla        VARCHAR(10) NOT NULL,
  color        VARCHAR(30) NOT NULL,
  stock        INT NOT NULL DEFAULT 0,
  UNIQUE KEY uq_variante (id_producto, talla, color),
  CONSTRAINT fk_var_prod FOREIGN KEY (id_producto) REFERENCES productos(id_producto) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS apartados (
  id_apartado     INT AUTO_INCREMENT PRIMARY KEY,
  folio           VARCHAR(20) NOT NULL UNIQUE,
  id_usuario      INT NOT NULL,
  id_variante     INT NOT NULL,
  cantidad        INT NOT NULL,
  precio_unitario DECIMAL(10,2) NOT NULL,
  estado          ENUM('Pendiente','Listo para recoger','Entregado','Cancelado') NOT NULL DEFAULT 'Pendiente',
  fecha_apartado  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_limite    DATETIME NOT NULL,
  CONSTRAINT fk_ap_usuario  FOREIGN KEY (id_usuario)  REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  CONSTRAINT fk_ap_variante FOREIGN KEY (id_variante) REFERENCES variantes(id_variante)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Datos de ejemplo
INSERT IGNORE INTO categorias (id_categoria, nombre) VALUES
  (1, 'Vestidos'), (2, 'Blusas'), (3, 'Pantalones'), (4, 'Chamarras'), (5, 'Accesorios');

INSERT IGNORE INTO productos (id_producto, id_categoria, nombre, descripcion, precio, imagen_url) VALUES
  (1, 1, 'Vestido midi floral', 'Vestido de tela ligera con estampado floral, ideal para primavera.', 649.00,
     'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=600'),
  (2, 2, 'Blusa de lino', 'Blusa fresca de lino con manga 3/4.', 389.00,
     'https://images.unsplash.com/photo-1564257631407-4deb1f99d992?w=600'),
  (3, 3, 'Jeans tiro alto', 'Mezclilla elástica de tiro alto, corte recto.', 559.00,
     'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=600'),
  (4, 4, 'Chamarra de mezclilla', 'Chamarra clásica de mezclilla con botones metálicos.', 799.00,
     'https://images.unsplash.com/photo-1551537482-f2075a1d41f2?w=600'),
  (5, 5, 'Bolsa tote', 'Bolsa amplia de lona para el día a día.', 299.00,
     'https://images.unsplash.com/photo-1544816155-12df9643f363?w=600');

INSERT IGNORE INTO variantes (id_producto, talla, color, stock) VALUES
  (1, 'CH', 'Rosa', 4), (1, 'M', 'Rosa', 2), (1, 'G', 'Azul', 0),
  (2, 'CH', 'Blanco', 5), (2, 'M', 'Beige', 3),
  (3, '28', 'Azul', 6), (3, '30', 'Azul', 1), (3, '30', 'Negro', 3),
  (4, 'M', 'Azul', 2), (4, 'G', 'Azul', 2),
  (5, 'Única', 'Natural', 8);

-- Para probar las funciones de empleado (administrar catálogo), cambia el rol de tu usuario:
-- UPDATE usuarios SET rol = 'empleado' WHERE correo = 'tu_correo@ejemplo.com';

-- Celulares registrados para notificaciones push (Firebase Cloud Messaging)
CREATE TABLE IF NOT EXISTS dispositivos (
  id_dispositivo INT AUTO_INCREMENT PRIMARY KEY,
  id_usuario     INT NOT NULL,
  token          VARCHAR(255) NOT NULL UNIQUE,
  plataforma     VARCHAR(20) NOT NULL DEFAULT 'android',
  fecha_registro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_disp_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
