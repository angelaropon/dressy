<?php
// Utilidades compartidas por los endpoints del catálogo y apartados

function responder(int $codigo, array $datos): void {
    http_response_code($codigo);
    echo json_encode($datos);
    exit;
}

function leerJson(int $maxBytes = 4096): array {
    $raw = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
    if ($raw === false || strlen($raw) > $maxBytes) {
        responder(413, ['ok' => false, 'mensaje' => 'Solicitud demasiado grande']);
    }
    $d = json_decode($raw, true);
    if (!is_array($d)) {
        responder(400, ['ok' => false, 'mensaje' => 'Solicitud inválida']);
    }
    return $d;
}

function requerirEmpleado(array $u): void {
    global $pdo;
    if ($u['rol'] !== 'empleado') {
        registrarEvento($pdo, $u['id_usuario'], 'acceso_denegado', $_SERVER['SCRIPT_NAME'] ?? '');
        responder(403, ['ok' => false, 'mensaje' => 'Solo el personal de tienda puede hacer esto']);
    }
}

function texto(array $d, string $campo): string {
    return is_string($d[$campo] ?? null) ? trim($d[$campo]) : '';
}
