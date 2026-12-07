<?php
require 'config/cors.php';
require 'config/db.php';
require 'config/auth.php';

const MAX_INTENTOS = 5;
const MINUTOS_BLOQUEO = 5;

function responder(int $codigo, array $datos): void {
    http_response_code($codigo);
    echo json_encode($datos);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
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

// Máximo 20 intentos de inicio de sesión por IP cada 15 minutos (además del bloqueo por cuenta)
limitar($pdo, 'login', ipCliente(), 20, 900);

$correo     = is_string($d['correo'] ?? null) ? strtolower(trim($d['correo'])) : '';
$contrasena = is_string($d['contrasena'] ?? null) ? $d['contrasena'] : '';

if ($correo === '' || $contrasena === '') {
    responder(400, ['ok' => false, 'mensaje' => 'Ingresa tu correo y contraseña']);
}
if (strlen($correo) > 150 || strlen($contrasena) > 72) {
    responder(401, ['ok' => false, 'mensaje' => 'Correo o contraseña incorrectos']);
}

$stmt = $pdo->prepare(
    'SELECT id_usuario, nombre, correo, contrasena_hash, rol, intentos_fallidos,
            (bloqueado_hasta IS NOT NULL AND bloqueado_hasta > NOW()) AS bloqueado
     FROM usuarios WHERE correo = ?'
);
$stmt->execute([$correo]);
$u = $stmt->fetch();

if ($u && (int)$u['bloqueado'] === 1) {
    registrarEvento($pdo, (int)$u['id_usuario'], 'login_bloqueado');
    responder(429, [
        'ok' => false,
        'mensaje' => 'Demasiados intentos fallidos. Intenta de nuevo en ' . MINUTOS_BLOQUEO . ' minutos.',
    ]);
}

// Si el correo no existe se verifica contra un hash de relleno para que el tiempo de respuesta
// sea el mismo y no se pueda averiguar qué correos están registrados
$hashRelleno = '$2y$10$YypZMK5khKerfY8lhxAn1.3qwyBAll16LINgSOU3vbztBXBONcDUi';
$valida = password_verify($contrasena, $u ? $u['contrasena_hash'] : $hashRelleno);

if (!$u || !$valida) {
    registrarEvento($pdo, $u ? (int)$u['id_usuario'] : null, 'login_fallido');
    if ($u) {
        $intentos = (int)$u['intentos_fallidos'] + 1;
        if ($intentos >= MAX_INTENTOS) {
            $pdo->prepare(
                'UPDATE usuarios SET intentos_fallidos = 0,
                 bloqueado_hasta = DATE_ADD(NOW(), INTERVAL ' . MINUTOS_BLOQUEO . ' MINUTE)
                 WHERE id_usuario = ?'
            )->execute([$u['id_usuario']]);
        } else {
            $pdo->prepare('UPDATE usuarios SET intentos_fallidos = ? WHERE id_usuario = ?')
                ->execute([$intentos, $u['id_usuario']]);
        }
    }
    responder(401, ['ok' => false, 'mensaje' => 'Correo o contraseña incorrectos']);
}

$pdo->prepare('UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id_usuario = ?')
    ->execute([$u['id_usuario']]);

$pdo->prepare('DELETE FROM sesiones WHERE expira < NOW()')->execute();

registrarEvento($pdo, (int)$u['id_usuario'], 'login_ok');

$token = bin2hex(random_bytes(32));
$pdo->prepare(
    'INSERT INTO sesiones (id_usuario, token_hash, expira)
     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ' . MINUTOS_SESION . ' MINUTE))'
)->execute([$u['id_usuario'], hash('sha256', $token)]);

responder(200, [
    'ok' => true,
    'mensaje' => 'Inicio de sesión exitoso',
    'token' => $token,
    'usuario' => [
        'id_usuario' => (int)$u['id_usuario'],
        'nombre'     => $u['nombre'],
        'correo'     => $u['correo'],
        'rol'        => $u['rol'],
    ],
]);