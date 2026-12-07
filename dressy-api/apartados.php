<?php
// Apartados (preventa)
// GET  apartados.php                -> mis apartados (empleado: todos)
// GET  apartados.php?folio=XXXX     -> detalle de un ticket
// POST apartados.php                -> crear apartado {id_variante, cantidad}
// PUT  apartados.php?folio=XXXX     -> cambiar estado {estado}
//        cliente: solo puede cancelar si está Pendiente
//        empleado: Pendiente -> Listo para recoger -> Entregado
require 'config/cors.php';
require 'config/db.php';
require 'config/auth.php';
require 'config/util.php';
require 'config/notificaciones.php';

const DIAS_PARA_RECOGER = 3;
const MAX_POR_APARTADO = 5;
const MAX_ACTIVOS_POR_CLIENTE = 10; // evita que una cuenta acapare el inventario

$u = requerirUsuario($pdo);
$metodo = $_SERVER['REQUEST_METHOD'];
$folio = isset($_GET['folio']) && is_string($_GET['folio']) ? strtoupper(trim($_GET['folio'])) : '';
// El folio tiene formato fijo; cualquier otra cosa se rechaza antes de tocar la base
if ($folio !== '' && !preg_match('/^DR-[A-F0-9]{8}$/', $folio)) {
    responder(404, ['ok' => false, 'mensaje' => 'No se encontró el apartado']);
}

const SELECT_APARTADO = "SELECT a.id_apartado, a.folio, a.cantidad, a.precio_unitario, a.estado,
        DATE_FORMAT(a.fecha_apartado, '%d/%m/%Y %H:%i') AS fecha_apartado,
        DATE_FORMAT(a.fecha_limite, '%d/%m/%Y') AS fecha_limite,
        v.talla, v.color, p.id_producto, p.nombre AS producto, p.imagen_url,
        u.nombre AS cliente, a.id_usuario
    FROM apartados a
    JOIN variantes v ON v.id_variante = a.id_variante
    JOIN productos p ON p.id_producto = v.id_producto
    JOIN usuarios  u ON u.id_usuario  = a.id_usuario";

function formatear(array $a): array {
    $a['id_apartado']     = (int)$a['id_apartado'];
    $a['id_producto']     = (int)$a['id_producto'];
    $a['id_usuario']      = (int)$a['id_usuario'];
    $a['cantidad']        = (int)$a['cantidad'];
    $a['precio_unitario'] = (float)$a['precio_unitario'];
    $a['total']           = round($a['cantidad'] * $a['precio_unitario'], 2);
    return $a;
}

function buscarPorFolio(PDO $pdo, string $folio, array $u): array {
    $stmt = $pdo->prepare(SELECT_APARTADO . ' WHERE a.folio = ?');
    $stmt->execute([$folio]);
    $a = $stmt->fetch();
    if (!$a || ($u['rol'] !== 'empleado' && (int)$a['id_usuario'] !== $u['id_usuario'])) {
        responder(404, ['ok' => false, 'mensaje' => 'No se encontró el apartado']);
    }
    return formatear($a);
}

// ---------- GET ----------
if ($metodo === 'GET') {
    if ($folio !== '') {
        responder(200, ['ok' => true, 'apartado' => buscarPorFolio($pdo, $folio, $u)]);
    }
    if ($u['rol'] === 'empleado') {
        $stmt = $pdo->query(SELECT_APARTADO . ' ORDER BY a.fecha_apartado DESC LIMIT 200');
    } else {
        $stmt = $pdo->prepare(SELECT_APARTADO . ' WHERE a.id_usuario = ? ORDER BY a.fecha_apartado DESC');
        $stmt->execute([$u['id_usuario']]);
    }
    responder(200, ['ok' => true, 'apartados' => array_map('formatear', $stmt->fetchAll())]);
}

// ---------- POST: crear apartado ----------
if ($metodo === 'POST') {
    $d = leerJson();
    // Solo enteros reales (rechaza "1e3", "2.5", textos o inyecciones)
    $idVariante = filter_var($d['id_variante'] ?? null, FILTER_VALIDATE_INT) ?: 0;
    $cantidad   = filter_var($d['cantidad'] ?? null, FILTER_VALIDATE_INT) ?: 0;

    limitar($pdo, 'apartar', (string)$u['id_usuario'], 20, 3600);

    $activos = $pdo->prepare("SELECT COUNT(*) FROM apartados WHERE id_usuario = ? AND estado IN ('Pendiente','Listo para recoger')");
    $activos->execute([$u['id_usuario']]);
    if ((int)$activos->fetchColumn() >= MAX_ACTIVOS_POR_CLIENTE) {
        responder(409, ['ok' => false, 'mensaje' => 'Tienes demasiados apartados activos. Recoge o cancela alguno para apartar más.']);
    }

    if ($idVariante <= 0) responder(400, ['ok' => false, 'mensaje' => 'Elige talla y color']);
    if ($cantidad < 1 || $cantidad > MAX_POR_APARTADO) {
        responder(400, ['ok' => false, 'mensaje' => 'Puedes apartar de 1 a ' . MAX_POR_APARTADO . ' piezas']);
    }

    $pdo->beginTransaction();
    // FOR UPDATE bloquea la fila para que dos personas no aparten la última pieza al mismo tiempo
    $stmt = $pdo->prepare(
        'SELECT v.stock, p.precio FROM variantes v
         JOIN productos p ON p.id_producto = v.id_producto
         WHERE v.id_variante = ? AND p.activo = 1 FOR UPDATE'
    );
    $stmt->execute([$idVariante]);
    $v = $stmt->fetch();

    if (!$v) {
        $pdo->rollBack();
        responder(404, ['ok' => false, 'mensaje' => 'Esa prenda ya no está disponible']);
    }
    if ((int)$v['stock'] < $cantidad) {
        $pdo->rollBack();
        responder(409, ['ok' => false, 'mensaje' => 'Solo quedan ' . (int)$v['stock'] . ' piezas de esa talla y color']);
    }

    $pdo->prepare('UPDATE variantes SET stock = stock - ? WHERE id_variante = ?')->execute([$cantidad, $idVariante]);

    $nuevoFolio = 'DR-' . strtoupper(bin2hex(random_bytes(4)));
    $pdo->prepare(
        'INSERT INTO apartados (folio, id_usuario, id_variante, cantidad, precio_unitario, fecha_limite)
         VALUES (?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ' . DIAS_PARA_RECOGER . ' DAY))'
    )->execute([$nuevoFolio, $u['id_usuario'], $idVariante, $cantidad, $v['precio']]);
    $pdo->commit();

    $apartado = buscarPorFolio($pdo, $nuevoFolio, $u);
    registrarEvento($pdo, $u['id_usuario'], 'apartado_creado', $nuevoFolio);
    // API de terceros (Brevo): correo de confirmación con el QR del ticket
    correoApartado($apartado, $u['correo']);

    responder(201, ['ok' => true, 'mensaje' => 'Apartado creado', 'apartado' => $apartado]);
}

// ---------- PUT: cambiar estado ----------
if ($metodo === 'PUT') {
    if ($folio === '') responder(400, ['ok' => false, 'mensaje' => 'Falta el folio']);
    $a = buscarPorFolio($pdo, $folio, $u);
    $nuevo = texto(leerJson(), 'estado');

    $siguiente = [
        'Pendiente' => ['Listo para recoger', 'Cancelado'],
        'Listo para recoger' => ['Entregado', 'Cancelado'],
    ];
    $permitidos = $siguiente[$a['estado']] ?? [];

    if ($u['rol'] !== 'empleado') {
        $permitidos = $a['estado'] === 'Pendiente' ? ['Cancelado'] : [];
    }
    if (!in_array($nuevo, $permitidos, true)) {
        responder(400, ['ok' => false, 'mensaje' => "No se puede cambiar de \"{$a['estado']}\" a \"$nuevo\""]);
    }

    $pdo->beginTransaction();
    $pdo->prepare('UPDATE apartados SET estado = ? WHERE id_apartado = ?')->execute([$nuevo, $a['id_apartado']]);
    if ($nuevo === 'Cancelado') {
        // Regresa las piezas al inventario
        $pdo->prepare(
            'UPDATE variantes v JOIN apartados a ON a.id_variante = v.id_variante
             SET v.stock = v.stock + a.cantidad WHERE a.id_apartado = ?'
        )->execute([$a['id_apartado']]);
    }
    $pdo->commit();
    registrarEvento($pdo, $u['id_usuario'], 'estado_' . strtolower(str_replace(' ', '_', $nuevo)), $a['folio']);

    // API de terceros (Firebase Cloud Messaging): avisa al cliente con una notificación push
    if ($u['rol'] === 'empleado') {
        $mensajes = [
            'Listo para recoger' => ['¡Tu apartado está listo! 🛍️', "Ya puedes recoger tu {$a['producto']} en tienda. Folio {$a['folio']}."],
            'Entregado'          => ['¡Gracias por recoger tu apartado!', "Disfruta tu {$a['producto']}. Folio {$a['folio']}."],
            'Cancelado'          => ['Apartado cancelado', "Tu apartado {$a['folio']} fue cancelado."],
        ];
        [$titulo, $cuerpo] = $mensajes[$nuevo];
        enviarPush($pdo, $a['id_usuario'], $titulo, $cuerpo, ['folio' => $a['folio'], 'estado' => $nuevo]);
    }

    responder(200, ['ok' => true, 'mensaje' => "Estado actualizado a $nuevo", 'apartado' => buscarPorFolio($pdo, $folio, $u)]);
}

responder(405, ['ok' => false, 'mensaje' => 'Método no permitido']);
