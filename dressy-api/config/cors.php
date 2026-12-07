<?php
set_exception_handler(function (Throwable $e) {
    error_log('DRESSY API: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['ok' => false, 'mensaje' => 'Error interno del servidor']);
    exit;
});

$permitidos = [
    'http://localhost:8100',
    'http://localhost',
    'https://localhost',      // app instalada en Android (Capacitor)
    'capacitor://localhost',
    'ionic://localhost',
];
$origen = $_SERVER['HTTP_ORIGIN'] ?? '';

if (in_array($origen, $permitidos, true)) {
    header("Access-Control-Allow-Origin: $origen");
    header("Vary: Origin");
}
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Content-Type: application/json; charset=UTF-8");
header("X-Content-Type-Options: nosniff");
// Cabeceras de seguridad: la API solo responde JSON, no se puede incrustar ni cachear
header("X-Frame-Options: DENY");
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
header("Referrer-Policy: no-referrer");
header("Cache-Control: no-store");
header("Permissions-Policy: camera=(), microphone=(), geolocation=()");
if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
    header("Strict-Transport-Security: max-age=31536000; includeSubDomains");
}
header_remove('X-Powered-By');
ini_set('display_errors', '0');
ini_set('expose_php', '0');

// Solo métodos conocidos
$metodosPermitidos = ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'];
if (!in_array($_SERVER['REQUEST_METHOD'] ?? '', $metodosPermitidos, true)) {
    http_response_code(405);
    echo json_encode(['ok' => false, 'mensaje' => 'Método no permitido']);
    exit;
}

// Si la solicitud trae cuerpo, debe ser JSON (bloquea envíos de formularios desde otros sitios)
$tieneCuerpo = (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0;
$tipo = strtolower($_SERVER['CONTENT_TYPE'] ?? '');
if ($tieneCuerpo && in_array($_SERVER['REQUEST_METHOD'], ['POST', 'PUT', 'DELETE'], true)
    && !str_starts_with($tipo, 'application/json')) {
    http_response_code(415);
    echo json_encode(['ok' => false, 'mensaje' => 'El contenido debe enviarse como JSON']);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}