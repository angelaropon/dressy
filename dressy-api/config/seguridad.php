<?php
// ============================================================
//  DRESSY · Utilidades de seguridad
//   - Límite de solicitudes (rate limiting) por IP o por usuario
//   - Bitácora de eventos de seguridad (auditoría)
//   - Validación de texto sin etiquetas HTML
// ============================================================

/** IP del cliente (solo REMOTE_ADDR: las cabeceras X-Forwarded-For se pueden falsificar). */
function ipCliente(): string {
    return substr($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0', 0, 45);
}

/**
 * Permite como máximo $max solicitudes de una acción en una ventana de $segundos.
 * Si se excede, responde 429 y termina. La clave se guarda como hash (no se guarda la IP en claro).
 */
function limitar(PDO $pdo, string $accion, string $sujeto, int $max, int $segundos): void {
    $clave = hash('sha256', $accion . '|' . $sujeto);
    $pdo->prepare('DELETE FROM limites WHERE ventana_fin < NOW()')->execute();

    $stmt = $pdo->prepare('SELECT conteo FROM limites WHERE clave = ? AND ventana_fin >= NOW()');
    $stmt->execute([$clave]);
    $conteo = $stmt->fetchColumn();

    if ($conteo === false) {
        $pdo->prepare(
            'INSERT INTO limites (clave, conteo, ventana_fin) VALUES (?, 1, DATE_ADD(NOW(), INTERVAL ? SECOND))
             ON DUPLICATE KEY UPDATE conteo = 1, ventana_fin = VALUES(ventana_fin)'
        )->execute([$clave, $segundos]);
        return;
    }
    if ((int)$conteo >= $max) {
        registrarEvento($pdo, null, 'limite_excedido', $accion);
        http_response_code(429);
        header('Retry-After: ' . $segundos);
        echo json_encode(['ok' => false, 'mensaje' => 'Demasiadas solicitudes. Espera un momento e intenta de nuevo.']);
        exit;
    }
    $pdo->prepare('UPDATE limites SET conteo = conteo + 1 WHERE clave = ?')->execute([$clave]);
}

/** Guarda un evento de seguridad. Nunca detiene la solicitud si falla. */
function registrarEvento(PDO $pdo, ?int $idUsuario, string $evento, string $detalle = ''): void {
    try {
        $pdo->prepare(
            'INSERT INTO bitacora (id_usuario, evento, detalle, ip_hash) VALUES (?, ?, ?, ?)'
        )->execute([$idUsuario, substr($evento, 0, 40), mb_substr($detalle, 0, 255), hash('sha256', ipCliente())]);
    } catch (Throwable $e) {
        error_log('DRESSY bitacora: ' . $e->getMessage());
    }
}

/** true si el texto contiene etiquetas HTML o caracteres de control (defensa contra XSS almacenado). */
function tieneEtiquetas(string $texto): bool {
    return $texto !== strip_tags($texto) || preg_match('/[<>]|[\x00-\x08\x0B\x0C\x0E-\x1F]/', $texto) === 1;
}
