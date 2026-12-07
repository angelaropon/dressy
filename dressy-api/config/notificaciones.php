<?php
// ============================================================
//  APIs de terceros que usa el backend:
//   - Brevo API: correos transaccionales
//   - Firebase Cloud Messaging (FCM HTTP v1): notificaciones push
//  Las llamadas se hacen desde el servidor para no exponer las
//  credenciales en la app. Si fallan, solo se registra el error:
//  nunca detienen el registro ni el apartado.
// ============================================================
require_once __DIR__ . '/claves.php';

function postHttp(string $url, string $cuerpo, array $encabezados): array {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $cuerpo,
        CURLOPT_HTTPHEADER     => $encabezados,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_TIMEOUT        => 8,
    ]);
    $respuesta = curl_exec($ch);
    $codigo = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $error = curl_error($ch);
    curl_close($ch);
    return [$codigo, $respuesta === false ? $error : $respuesta];
}

// ---------------------------------------------------------------- Brevo

function brevoConfigurado(): bool {
    return !str_starts_with(BREVO_API_KEY, 'TU_');
}

function enviarCorreo(string $correo, string $nombre, string $asunto, string $html): bool {
    if (!brevoConfigurado()) return false;
    try {
        [$codigo, $resp] = postHttp('https://api.brevo.com/v3/smtp/email', json_encode([
            'sender'      => ['name' => BREVO_REMITENTE_NOMBRE, 'email' => BREVO_REMITENTE_CORREO],
            'to'          => [['email' => $correo, 'name' => $nombre]],
            'subject'     => $asunto,
            'htmlContent' => $html,
        ]), [
            'accept: application/json',
            'content-type: application/json',
            'api-key: ' . BREVO_API_KEY,
        ]);
        if ($codigo >= 300) {
            error_log("DRESSY Brevo $codigo: $resp");
            return false;
        }
        return true;
    } catch (Throwable $e) {
        error_log('DRESSY Brevo: ' . $e->getMessage());
        return false;
    }
}

function plantillaCorreo(string $titulo, string $contenido): string {
    $t = htmlspecialchars($titulo);
    return <<<HTML
<div style="font-family:Arial,sans-serif;background:#faf6f1;padding:24px">
  <div style="max-width:480px;margin:auto;background:#fff;border-radius:16px;overflow:hidden">
    <div style="background:#1f1b1a;color:#fff;text-align:center;padding:22px;letter-spacing:6px;font-size:22px;font-weight:bold">DRESSY</div>
    <div style="padding:24px;color:#1f1b1a;line-height:1.5">
      <h2 style="margin-top:0">$t</h2>
      $contenido
    </div>
    <div style="padding:14px;text-align:center;font-size:12px;color:#7a7270">Este correo se envió automáticamente desde la app DRESSY.</div>
  </div>
</div>
HTML;
}

function correoBienvenida(string $correo, string $nombre): void {
    $n = htmlspecialchars($nombre);
    enviarCorreo($correo, $nombre, 'Bienvenida a DRESSY', plantillaCorreo(
        "¡Hola, $n!",
        '<p>Tu cuenta en DRESSY se creó correctamente.</p>
         <p>Ya puedes explorar el catálogo, apartar tus prendas desde el celular y recogerlas en tienda con tu ticket QR.</p>'
    ));
}

function correoApartado(array $a, string $correo): void {
    $folio = htmlspecialchars($a['folio']);
    $qr = 'https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=10&data=' . urlencode('DRESSY:' . $a['folio']);
    $prenda = htmlspecialchars($a['producto']);
    $detalle = htmlspecialchars("Talla {$a['talla']} · {$a['color']} · {$a['cantidad']} pieza(s)");
    $total = number_format($a['total'], 2);
    $limite = htmlspecialchars($a['fecha_limite']);
    enviarCorreo($correo, $a['cliente'], "Tu apartado $folio está confirmado", plantillaCorreo(
        'Apartado confirmado',
        "<p>Apartaste <b>$prenda</b><br>$detalle</p>
         <p style=\"text-align:center\"><img src=\"$qr\" width=\"200\" height=\"200\" alt=\"QR\"><br>
         <b style=\"font-size:18px;letter-spacing:2px\">$folio</b></p>
         <p>Total a pagar en tienda: <b>\$$total MXN</b><br>Recoge antes del: <b>$limite</b></p>
         <p>Te avisaremos con una notificación cuando tu apartado esté listo para recoger.</p>"
    ));
}

// ---------------------------------------------------------------- FCM

function fcmCuenta(): ?array {
    $c = json_decode(FCM_CUENTA_JSON, true);
    return is_array($c) && isset($c['client_email'], $c['private_key'], $c['project_id']) ? $c : null;
}

function base64Url(string $datos): string {
    return rtrim(strtr(base64_encode($datos), '+/', '-_'), '=');
}

/** Obtiene un token OAuth2 de Google firmando un JWT con la cuenta de servicio (se guarda ~55 min). */
function fcmTokenAcceso(array $c): ?string {
    $cache = sys_get_temp_dir() . '/dressy_fcm_' . md5($c['client_email']) . '.json';
    if (is_file($cache)) {
        $g = json_decode((string)file_get_contents($cache), true);
        if (is_array($g) && ($g['expira'] ?? 0) > time() + 60) return $g['token'];
    }

    $ahora = time();
    $jwt = base64Url(json_encode(['alg' => 'RS256', 'typ' => 'JWT'])) . '.' . base64Url(json_encode([
        'iss'   => $c['client_email'],
        'scope' => 'https://www.googleapis.com/auth/firebase.messaging',
        'aud'   => 'https://oauth2.googleapis.com/token',
        'iat'   => $ahora,
        'exp'   => $ahora + 3600,
    ]));
    if (!openssl_sign($jwt, $firma, $c['private_key'], OPENSSL_ALGO_SHA256)) {
        error_log('DRESSY FCM: no se pudo firmar el JWT (revisa private_key)');
        return null;
    }
    $jwt .= '.' . base64Url($firma);

    [$codigo, $resp] = postHttp('https://oauth2.googleapis.com/token', http_build_query([
        'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        'assertion'  => $jwt,
    ]), ['content-type: application/x-www-form-urlencoded']);
    $d = json_decode((string)$resp, true);
    if ($codigo !== 200 || empty($d['access_token'])) {
        error_log("DRESSY FCM OAuth $codigo: $resp");
        return null;
    }
    @file_put_contents($cache, json_encode(['token' => $d['access_token'], 'expira' => $ahora + (int)$d['expires_in']]));
    return $d['access_token'];
}

/** Envía una notificación push a todos los celulares registrados de un usuario. */
function enviarPush(PDO $pdo, int $idUsuario, string $titulo, string $cuerpo, array $datos = []): int {
    $c = fcmCuenta();
    if ($c === null) return 0;
    try {
        $stmt = $pdo->prepare('SELECT token FROM dispositivos WHERE id_usuario = ?');
        $stmt->execute([$idUsuario]);
        $tokens = $stmt->fetchAll(PDO::FETCH_COLUMN);
        if (!$tokens) return 0;

        $acceso = fcmTokenAcceso($c);
        if ($acceso === null) return 0;

        $url = "https://fcm.googleapis.com/v1/projects/{$c['project_id']}/messages:send";
        $enviados = 0;
        foreach ($tokens as $token) {
            [$codigo, $resp] = postHttp($url, json_encode([
                'message' => [
                    'token'        => $token,
                    'notification' => ['title' => $titulo, 'body' => $cuerpo],
                    'data'         => array_map('strval', $datos),
                    'android'      => ['priority' => 'high'],
                ],
            ]), ['authorization: Bearer ' . $acceso, 'content-type: application/json']);

            if ($codigo === 200) {
                $enviados++;
            } elseif ($codigo === 404 || str_contains((string)$resp, 'UNREGISTERED')) {
                // El celular ya no existe o desinstaló la app: se borra el token
                $pdo->prepare('DELETE FROM dispositivos WHERE token = ?')->execute([$token]);
            } else {
                error_log("DRESSY FCM $codigo: $resp");
            }
        }
        return $enviados;
    } catch (Throwable $e) {
        error_log('DRESSY FCM: ' . $e->getMessage());
        return 0;
    }
}
