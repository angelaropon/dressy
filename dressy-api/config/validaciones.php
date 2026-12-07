<?php
function validarNombre(string $nombre): ?string {
    $largo = mb_strlen($nombre);
    if ($largo < 2 || $largo > 100) {
        return 'El nombre debe tener entre 2 y 100 caracteres';
    }
    if (!preg_match('/^[\p{L}\p{M}\s\'.-]+$/u', $nombre)) {
        return 'El nombre solo puede contener letras, espacios, punto, apóstrofo y guion';
    }
    return null;
}

function validarCorreo(string $correo): ?string {
    $formato = '/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/';
    if (strlen($correo) > 150 || !filter_var($correo, FILTER_VALIDATE_EMAIL) || !preg_match($formato, $correo)) {
        return 'El correo no es válido (ejemplo: nombre@correo.com)';
    }
    return null;
}

function normalizarTelefono(string $telefono): string {
    return preg_replace('/[\s\-().]/', '', $telefono);
}

function validarTelefono(string $telefono): ?string {
    return preg_match('/^\d{10}$/', $telefono) ? null : 'El teléfono debe tener 10 dígitos';
}