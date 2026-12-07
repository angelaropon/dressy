<?php
require 'config/cors.php';
require 'config/db.php';
require 'config/auth.php';
require 'config/validaciones.php';

function responder(int $codigo, array $datos): void {
    http_response_code($codigo);
    echo json_encode($datos);
    exit;
}

$u = requerirUsuario($pdo);
$metodo = $_SERVER['REQUEST_METHOD'];

if ($metodo === 'GET') {
    responder(200, ['ok' => true, 'perfil' => $u]);
}
if ($metodo !== 'POST') {
    responder(405, ['ok' => false, 'mensaje' => 'Método no permitido']);
}

$raw = file_get_contents('php://input', false, null, 0, 4097);
if ($raw === false || strlen($raw) > 4096) {
    responder(413, ['ok' => false, 'mensaje' => 'Solicitud demasiado grande']);
}

$d = json_decode($raw, true);
if (!is_array($d)) {
    responder(400, ['ok' => false, 'mensaje' => 'Solicitud inválida']);
}

$nombre   = is_string($d['nombre'] ?? null) ? trim($d['nombre']) : '';
$telefono = is_string($d['telefono'] ?? null) ? normalizarTelefono($d['telefono']) : '';

if ($nombre === '' || $telefono === '') {
    responder(400, ['ok' => false, 'mensaje' => 'Completa todos los campos']);
}

$error = validarNombre($nombre) ?? validarTelefono($telefono);
if ($error !== null) {
    responder(400, ['ok' => false, 'mensaje' => $error]);
}

$pdo->prepare('UPDATE usuarios SET nombre = ?, telefono = ? WHERE id_usuario = ?')
    ->execute([$nombre, $telefono, $u['id_usuario']]);

$u['nombre']   = $nombre;
$u['telefono'] = $telefono;

responder(200, ['ok' => true, 'mensaje' => 'Datos actualizados', 'perfil' => $u]);