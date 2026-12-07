<?php
require 'config/cors.php';
require 'config/db.php';
require 'config/validaciones.php';
require 'config/politica_password.php';
require 'config/notificaciones.php';

function responder(int $codigo, string $mensaje): void {
    http_response_code($codigo);
    echo json_encode(['ok' => $codigo < 300, 'mensaje' => $mensaje]);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') responder(405, 'Método no permitido');

$raw = file_get_contents('php://input', false, null, 0, 4097);
if ($raw === false || strlen($raw) > 4096) responder(413, 'Solicitud demasiado grande');

$d = json_decode($raw, true);
if (!is_array($d)) responder(400, 'Solicitud inválida');

// Evita la creación masiva de cuentas: máximo 5 registros por IP por hora
limitar($pdo, 'registro', ipCliente(), 5, 3600);

$nombre     = is_string($d['nombre'] ?? null) ? trim($d['nombre']) : '';
$correo     = is_string($d['correo'] ?? null) ? strtolower(trim($d['correo'])) : '';
$telefono   = is_string($d['telefono'] ?? null) ? normalizarTelefono($d['telefono']) : '';
$contrasena = is_string($d['contrasena'] ?? null) ? $d['contrasena'] : '';
$acepto     = ($d['acepto_aviso'] ?? false) === true;

if ($nombre === '' || $correo === '' || $telefono === '' || $contrasena === '') {
    responder(400, 'Completa todos los campos');
}

$error = validarNombre($nombre) ?? validarCorreo($correo) ?? validarTelefono($telefono);
if ($error !== null) responder(400, $error);

$errorPass = validarPassword($contrasena, $nombre, $correo);
if ($errorPass !== null) responder(400, $errorPass);

if (!$acepto) {
    responder(400, 'Debes aceptar el aviso de privacidad para registrarte');
}

$stmt = $pdo->prepare('SELECT id_usuario FROM usuarios WHERE correo = ?');
$stmt->execute([$correo]);
if ($stmt->fetch()) responder(409, 'Ese correo ya está registrado');

$hash = password_hash($contrasena, PASSWORD_DEFAULT);

try {
    $stmt = $pdo->prepare(
        'INSERT INTO usuarios (nombre, correo, telefono, contrasena_hash, rol, acepto_aviso, fecha_aceptacion, version_aviso)
         VALUES (?, ?, ?, ?, "cliente", 1, NOW(), "1.1")'
    );
    $stmt->execute([$nombre, $correo, $telefono, $hash]);
} catch (PDOException $e) {
    if ($e->getCode() === '23000') responder(409, 'Ese correo ya está registrado');
    responder(500, 'No se pudo completar el registro');
}

registrarEvento($pdo, (int)$pdo->lastInsertId(), 'registro');

// API de terceros (Brevo): correo de bienvenida. Si falla, el registro sigue siendo válido.
correoBienvenida($correo, $nombre);

responder(201, 'Registro exitoso');