<?php
require 'config/cors.php';
require 'config/db.php';
require 'config/auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'mensaje' => 'Método no permitido']);
    exit;
}

$token = tokenDeLaSolicitud();
if ($token !== null) {
    $pdo->prepare('DELETE FROM sesiones WHERE token_hash = ?')->execute([hash('sha256', $token)]);
}

echo json_encode(['ok' => true, 'mensaje' => 'Sesión cerrada']);