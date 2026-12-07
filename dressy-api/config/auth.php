<?php
const MINUTOS_SESION = 30;

function tokenDeLaSolicitud(): ?string {
    $cabecera = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? null;

    if ($cabecera === null && function_exists('apache_request_headers')) {
        foreach (apache_request_headers() as $nombre => $valor) {
            if (strtolower($nombre) === 'authorization') {
                $cabecera = $valor;
                break;
            }
        }
    }

    if ($cabecera !== null && preg_match('/^Bearer\s+([a-f0-9]{64})$/i', trim($cabecera), $m)) {
        return strtolower($m[1]);
    }
    return null;
}

function sesionInvalida(): void {
    http_response_code(401);
    echo json_encode(['ok' => false, 'mensaje' => 'Tu sesión expiró. Inicia sesión de nuevo.']);
    exit;
}

function requerirUsuario(PDO $pdo): array {
    $token = tokenDeLaSolicitud();
    if ($token === null) sesionInvalida();

    $stmt = $pdo->prepare(
        "SELECT u.id_usuario, u.nombre, u.correo, u.telefono, u.rol, u.version_aviso,
                DATE_FORMAT(u.fecha_registro, '%d/%m/%Y') AS fecha_registro,
                DATE_FORMAT(u.fecha_aceptacion, '%d/%m/%Y') AS fecha_aceptacion
         FROM sesiones s
         JOIN usuarios u ON u.id_usuario = s.id_usuario
         WHERE s.token_hash = ? AND s.expira > NOW()"
    );
    $stmt->execute([hash('sha256', $token)]);
    $u = $stmt->fetch();

    if (!$u) sesionInvalida();
    $u['id_usuario'] = (int)$u['id_usuario'];
    return $u;
}