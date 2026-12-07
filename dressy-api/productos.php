<?php
// Catálogo de productos
// GET    productos.php                 -> lista (filtros: ?categoria=ID&q=texto)
// GET    productos.php?id=ID           -> detalle con variantes (talla, color, stock)
// POST   productos.php                 -> alta (solo empleado)
// PUT    productos.php?id=ID           -> edición (solo empleado)
// DELETE productos.php?id=ID           -> baja lógica (solo empleado)
require 'config/cors.php';
require 'config/db.php';
require 'config/auth.php';
require 'config/util.php';

$u = requerirUsuario($pdo);
$metodo = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;

function variantesDe(PDO $pdo, int $id): array {
    $stmt = $pdo->prepare(
        'SELECT id_variante, talla, color, stock FROM variantes WHERE id_producto = ? ORDER BY talla, color'
    );
    $stmt->execute([$id]);
    $vs = $stmt->fetchAll();
    foreach ($vs as &$v) {
        $v['id_variante'] = (int)$v['id_variante'];
        $v['stock'] = (int)$v['stock'];
    }
    return $vs;
}

function formatearProducto(array $p): array {
    $p['id_producto']  = (int)$p['id_producto'];
    $p['id_categoria'] = (int)$p['id_categoria'];
    $p['precio']       = (float)$p['precio'];
    if (isset($p['stock_total'])) $p['stock_total'] = (int)$p['stock_total'];
    return $p;
}

function validarProducto(PDO $pdo, array $d): array {
    $nombre      = texto($d, 'nombre');
    $descripcion = texto($d, 'descripcion');
    $imagen      = texto($d, 'imagen_url');
    $precio      = is_numeric($d['precio'] ?? null) ? round((float)$d['precio'], 2) : -1;
    $categoria   = is_numeric($d['id_categoria'] ?? null) ? (int)$d['id_categoria'] : 0;
    $variantes   = is_array($d['variantes'] ?? null) ? $d['variantes'] : [];

    if (tieneEtiquetas($nombre) || tieneEtiquetas($descripcion)) {
        responder(400, ['ok' => false, 'mensaje' => 'El nombre y la descripción no pueden contener etiquetas HTML ni los caracteres < >']);
    }
    if (mb_strlen($nombre) < 3 || mb_strlen($nombre) > 120) {
        responder(400, ['ok' => false, 'mensaje' => 'El nombre debe tener entre 3 y 120 caracteres']);
    }
    if (mb_strlen($descripcion) > 600) {
        responder(400, ['ok' => false, 'mensaje' => 'La descripción no puede pasar de 600 caracteres']);
    }
    if ($precio <= 0 || $precio > 100000) {
        responder(400, ['ok' => false, 'mensaje' => 'El precio debe ser mayor a 0']);
    }
    if ($imagen !== '') {
        $host = strtolower((string)parse_url($imagen, PHP_URL_HOST));
        $dominiosPermitidos = ['res.cloudinary.com', 'images.unsplash.com'];
        if (strlen($imagen) > 400 || !preg_match('#^https://#i', $imagen)
            || !filter_var($imagen, FILTER_VALIDATE_URL) || !in_array($host, $dominiosPermitidos, true)) {
            responder(400, ['ok' => false, 'mensaje' => 'La imagen debe ser una URL https de Cloudinary']);
        }
    }
    $stmt = $pdo->prepare('SELECT 1 FROM categorias WHERE id_categoria = ?');
    $stmt->execute([$categoria]);
    if (!$stmt->fetch()) {
        responder(400, ['ok' => false, 'mensaje' => 'Selecciona una categoría válida']);
    }
    if (count($variantes) < 1 || count($variantes) > 40) {
        responder(400, ['ok' => false, 'mensaje' => 'Agrega al menos una talla/color con su existencia']);
    }

    $limpias = [];
    $vistas = [];
    foreach ($variantes as $v) {
        $talla = is_array($v) ? texto($v, 'talla') : '';
        $color = is_array($v) ? texto($v, 'color') : '';
        $stock = is_array($v) && is_numeric($v['stock'] ?? null) ? (int)$v['stock'] : -1;
        if (tieneEtiquetas($talla) || tieneEtiquetas($color)) {
            responder(400, ['ok' => false, 'mensaje' => 'La talla y el color no pueden contener etiquetas HTML']);
        }
        if ($talla === '' || $color === '' || mb_strlen($talla) > 10 || mb_strlen($color) > 30) {
            responder(400, ['ok' => false, 'mensaje' => 'Cada variante necesita talla (máx. 10) y color (máx. 30)']);
        }
        if ($stock < 0 || $stock > 9999) {
            responder(400, ['ok' => false, 'mensaje' => 'La existencia debe ser un número entre 0 y 9999']);
        }
        $clave = mb_strtolower("$talla|$color");
        if (isset($vistas[$clave])) {
            responder(400, ['ok' => false, 'mensaje' => "La combinación $talla / $color está repetida"]);
        }
        $vistas[$clave] = true;
        $limpias[] = ['talla' => $talla, 'color' => $color, 'stock' => $stock];
    }

    return [
        'nombre' => $nombre, 'descripcion' => $descripcion, 'precio' => $precio,
        'imagen_url' => $imagen === '' ? null : $imagen, 'id_categoria' => $categoria,
        'variantes' => $limpias,
    ];
}

function guardarVariantes(PDO $pdo, int $idProducto, array $variantes): void {
    $actuales = [];
    foreach (variantesDe($pdo, $idProducto) as $v) {
        $actuales[mb_strtolower($v['talla'] . '|' . $v['color'])] = $v['id_variante'];
    }

    $upd = $pdo->prepare('UPDATE variantes SET stock = ? WHERE id_variante = ?');
    $ins = $pdo->prepare('INSERT INTO variantes (id_producto, talla, color, stock) VALUES (?, ?, ?, ?)');

    foreach ($variantes as $v) {
        $clave = mb_strtolower($v['talla'] . '|' . $v['color']);
        if (isset($actuales[$clave])) {
            $upd->execute([$v['stock'], $actuales[$clave]]);
            unset($actuales[$clave]);
        } else {
            $ins->execute([$idProducto, $v['talla'], $v['color'], $v['stock']]);
        }
    }

    // Las que ya no vienen: se borran si no tienen apartados; si los tienen, se dejan en 0
    $usada = $pdo->prepare('SELECT 1 FROM apartados WHERE id_variante = ? LIMIT 1');
    $del   = $pdo->prepare('DELETE FROM variantes WHERE id_variante = ?');
    foreach ($actuales as $idVariante) {
        $usada->execute([$idVariante]);
        if ($usada->fetch()) {
            $upd->execute([0, $idVariante]);
        } else {
            $del->execute([$idVariante]);
        }
    }
}

// ---------- GET ----------
if ($metodo === 'GET') {
    if ($id > 0) {
        $stmt = $pdo->prepare(
            'SELECT p.id_producto, p.id_categoria, c.nombre AS categoria, p.nombre, p.descripcion,
                    p.precio, p.imagen_url
             FROM productos p JOIN categorias c ON c.id_categoria = p.id_categoria
             WHERE p.id_producto = ? AND p.activo = 1'
        );
        $stmt->execute([$id]);
        $p = $stmt->fetch();
        if (!$p) responder(404, ['ok' => false, 'mensaje' => 'El producto no existe']);

        $p = formatearProducto($p);
        $p['variantes'] = variantesDe($pdo, $id);
        responder(200, ['ok' => true, 'producto' => $p]);
    }

    // La existencia total se calcula con una subconsulta (compatible con el modo ONLY_FULL_GROUP_BY de los hostings)
    $sql = 'SELECT p.id_producto, p.id_categoria, c.nombre AS categoria, p.nombre, p.precio, p.imagen_url,
                   (SELECT COALESCE(SUM(v.stock), 0) FROM variantes v WHERE v.id_producto = p.id_producto) AS stock_total
            FROM productos p
            JOIN categorias c ON c.id_categoria = p.id_categoria
            WHERE p.activo = 1';
    $params = [];

    $cat = isset($_GET['categoria']) ? (int)$_GET['categoria'] : 0;
    if ($cat > 0) {
        $sql .= ' AND p.id_categoria = ?';
        $params[] = $cat;
    }
    $q = isset($_GET['q']) && is_string($_GET['q']) ? trim($_GET['q']) : '';
    if ($q !== '' && mb_strlen($q) <= 60) {
        $sql .= ' AND (p.nombre LIKE ? OR p.descripcion LIKE ?)';
        $like = '%' . addcslashes($q, '%_\\') . '%';
        $params[] = $like;
        $params[] = $like;
    }
    $sql .= ' ORDER BY p.fecha_alta DESC, p.id_producto DESC';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $lista = array_map('formatearProducto', $stmt->fetchAll());
    responder(200, ['ok' => true, 'productos' => $lista]);
}

// ---------- Alta / edición / baja (solo empleado) ----------
requerirEmpleado($u);
// Máximo 60 cambios al catálogo por hora por empleado
limitar($pdo, 'catalogo_escritura', (string)$u['id_usuario'], 60, 3600);

if ($metodo === 'POST') {
    $p = validarProducto($pdo, leerJson(16384));
    $pdo->beginTransaction();
    $pdo->prepare(
        'INSERT INTO productos (id_categoria, nombre, descripcion, precio, imagen_url) VALUES (?, ?, ?, ?, ?)'
    )->execute([$p['id_categoria'], $p['nombre'], $p['descripcion'], $p['precio'], $p['imagen_url']]);
    $nuevo = (int)$pdo->lastInsertId();
    guardarVariantes($pdo, $nuevo, $p['variantes']);
    $pdo->commit();
    registrarEvento($pdo, $u['id_usuario'], 'producto_alta', (string)$nuevo);
    responder(201, ['ok' => true, 'mensaje' => 'Producto agregado', 'id_producto' => $nuevo]);
}

if ($id <= 0) responder(400, ['ok' => false, 'mensaje' => 'Falta el id del producto']);

$existe = $pdo->prepare('SELECT 1 FROM productos WHERE id_producto = ? AND activo = 1');
$existe->execute([$id]);
if (!$existe->fetch()) responder(404, ['ok' => false, 'mensaje' => 'El producto no existe']);

if ($metodo === 'PUT') {
    $p = validarProducto($pdo, leerJson(16384));
    $pdo->beginTransaction();
    $pdo->prepare(
        'UPDATE productos SET id_categoria = ?, nombre = ?, descripcion = ?, precio = ?, imagen_url = ?
         WHERE id_producto = ?'
    )->execute([$p['id_categoria'], $p['nombre'], $p['descripcion'], $p['precio'], $p['imagen_url'], $id]);
    guardarVariantes($pdo, $id, $p['variantes']);
    $pdo->commit();
    registrarEvento($pdo, $u['id_usuario'], 'producto_edicion', (string)$id);
    responder(200, ['ok' => true, 'mensaje' => 'Producto actualizado']);
}

if ($metodo === 'DELETE') {
    // Baja lógica: el registro NO se borra de la base, solo se oculta del catálogo
    $pdo->prepare('UPDATE productos SET activo = 0 WHERE id_producto = ?')->execute([$id]);
    registrarEvento($pdo, $u['id_usuario'], 'producto_baja', (string)$id);
    responder(200, ['ok' => true, 'mensaje' => 'Producto eliminado del catálogo']);
}

responder(405, ['ok' => false, 'mensaje' => 'Método no permitido']);
