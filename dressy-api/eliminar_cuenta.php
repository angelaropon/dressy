<?php
require 'config/cors.php';
require 'config/db.php';
require 'config/auth.php';

function responder(int $codigo, array $datos): void {
    http_response_code($codigo);
    echo json_encode($datos);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    responder(405, ['ok' => false, 'mensaje' => 'Método no permitido']);
}

$u = requerirUsuario($pdo);

// Máximo 5 intentos por cuenta cada 15 minutos (evita adivinar la contraseña con un token robado)
limitar($pdo, 'eliminar_cuenta', (string)$u['id_usuario'], 5, 900);

$raw = file_get_contents('php://input', false, null, 0, 4097);
if ($raw === false || strlen($raw) > 4096) {
    responder(413, ['ok' => false, 'mensaje' => 'Solicitud demasiado grande']);
}

$d = json_decode($raw, true);
$contrasena = is_array($d) && is_string($d['contrasena'] ?? null) ? $d['contrasena'] : '';

if ($contrasena === '') {
    responder(400, ['ok' => false, 'mensaje' => 'Escribe tu contraseña para confirmar']);
}

$stmt = $pdo->prepare('SELECT contrasena_hash FROM usuarios WHERE id_usuario = ?');
$stmt->execute([$u['id_usuario']]);
$hash = $stmt->fetchColumn();

if (strlen($contrasena) > 72 || !$hash || !password_verify($contrasena, $hash)) {
    registrarEvento($pdo, $u['id_usuario'], 'eliminar_cuenta_fallido');
    responder(403, ['ok' => false, 'mensaje' => 'La contraseña es incorrecta']);
}

registrarEvento($pdo, null, 'cuenta_eliminada', 'usuario ' . $u['id_usuario']);
$pdo->prepare('DELETE FROM usuarios WHERE id_usuario = ?')->execute([$u['id_usuario']]);

responder(200, ['ok' => true, 'mensaje' => 'Tu cuenta fue eliminada']);