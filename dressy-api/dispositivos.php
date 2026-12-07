<?php
// Registro del celular para notificaciones push (Firebase Cloud Messaging)
// POST   dispositivos.php  {token, plataforma}  -> guarda el token del celular
// DELETE dispositivos.php  {token}              -> lo borra al cerrar sesión
require 'config/cors.php';
require 'config/db.php';
require 'config/auth.php';
require 'config/util.php';

$u = requerirUsuario($pdo);
limitar($pdo, 'dispositivos', (string)$u['id_usuario'], 30, 3600);
$d = leerJson();
$token = texto($d, 'token');

if ($token === '' || strlen($token) > 255 || !preg_match('/^[A-Za-z0-9_:\-\.]+$/', $token)) {
    responder(400, ['ok' => false, 'mensaje' => 'Token de dispositivo inválido']);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $plataforma = in_array(texto($d, 'plataforma'), ['android', 'ios'], true) ? texto($d, 'plataforma') : 'android';
    $pdo->prepare(
        'INSERT INTO dispositivos (id_usuario, token, plataforma) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE id_usuario = VALUES(id_usuario), plataforma = VALUES(plataforma), fecha_registro = NOW()'
    )->execute([$u['id_usuario'], $token, $plataforma]);
    responder(200, ['ok' => true, 'mensaje' => 'Dispositivo registrado']);
}

if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    $pdo->prepare('DELETE FROM dispositivos WHERE token = ? AND id_usuario = ?')->execute([$token, $u['id_usuario']]);
    responder(200, ['ok' => true, 'mensaje' => 'Dispositivo eliminado']);
}

responder(405, ['ok' => false, 'mensaje' => 'Método no permitido']);
