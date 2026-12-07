<?php
require 'config/cors.php';
require 'config/db.php';
require 'config/auth.php';
require 'config/util.php';

requerirUsuario($pdo);

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    responder(405, ['ok' => false, 'mensaje' => 'Método no permitido']);
}

$cats = $pdo->query('SELECT id_categoria, nombre FROM categorias ORDER BY nombre')->fetchAll();
foreach ($cats as &$c) $c['id_categoria'] = (int)$c['id_categoria'];

responder(200, ['ok' => true, 'categorias' => $cats]);
