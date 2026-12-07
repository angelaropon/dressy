<?php
const PASS_MIN = 8;
const PASS_MAX_BYTES = 72;
const PASS_COMUNES = [
    'password', 'contrasena', 'contraseña', 'qwerty', 'admin',
    'letmein', 'welcome', 'dressy', 'abc123', 'iloveyou',
];

function tieneSecuencia(string $p, int $largo = 4): bool {
    $p = strtolower($p);
    $n = strlen($p);
    for ($i = 0; $i <= $n - $largo; $i++) {
        $asc = true;
        $desc = true;
        for ($j = 1; $j < $largo; $j++) {
            $dif = ord($p[$i + $j]) - ord($p[$i + $j - 1]);
            if ($dif !== 1)  $asc = false;
            if ($dif !== -1) $desc = false;
        }
        if ($asc || $desc) return true;
    }
    return false;
}

function validarPassword(string $p, string $nombre, string $correo): ?string {
    if (strlen($p) > PASS_MAX_BYTES) {
        return 'La contraseña no puede pasar de ' . PASS_MAX_BYTES . ' caracteres (los acentos y emojis cuentan más de uno)';
    }
    if (mb_strlen($p) < PASS_MIN) {
        return 'La contraseña debe tener al menos ' . PASS_MIN . ' caracteres';
    }
    if (preg_match('/\s/u', $p))               return 'La contraseña no puede llevar espacios';
    if (!preg_match('/\p{Ll}/u', $p))          return 'La contraseña debe incluir una letra minúscula';
    if (!preg_match('/\p{Lu}/u', $p))          return 'La contraseña debe incluir una letra mayúscula';
    if (!preg_match('/\d/', $p))               return 'La contraseña debe incluir un número';
    if (!preg_match('/[^\p{L}\d\s]/u', $p))    return 'La contraseña debe incluir un símbolo (por ejemplo ! ? # $ %)';
    if (preg_match('/(.)\1{3,}/u', $p))        return 'No repitas el mismo carácter 4 veces seguidas';
    if (tieneSecuencia($p))                    return 'Evita secuencias como 1234 o abcd';

    $minus = mb_strtolower($p);
    foreach (PASS_COMUNES as $c) {
        if (str_contains($minus, $c)) return 'Esa contraseña es demasiado común o fácil de adivinar';
    }

    $local = mb_strtolower(trim(explode('@', $correo)[0]));
    if (mb_strlen($local) >= 3 && str_contains($minus, $local)) {
        return 'La contraseña no debe contener tu correo';
    }
    foreach (preg_split('/\s+/u', mb_strtolower($nombre)) as $parte) {
        if (mb_strlen($parte) >= 3 && str_contains($minus, $parte)) {
            return 'La contraseña no debe contener tu nombre';
        }
    }

    return null;
}