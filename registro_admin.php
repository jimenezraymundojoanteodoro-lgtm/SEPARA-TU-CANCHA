<?php
session_start();
header("Content-Type: application/json; charset=UTF-8");
require_once "app.php";

$raw = file_get_contents("php://input");
$datos = json_decode($raw, true);
if (!is_array($datos)) {
    $datos = $_POST;
}

$nombre = trim($datos["nombre"] ?? "");
$correo = strtolower(trim($datos["correo"] ?? ""));
$contrasena = (string)($datos["contrasena"] ?? "");

if (mb_strlen($nombre) < 2) {
    echo json_encode(["ok" => false, "mensaje" => "Escribe tu nombre o el nombre de tu complejo."]);
    exit;
}

if (!filter_var($correo, FILTER_VALIDATE_EMAIL)) {
    echo json_encode(["ok" => false, "mensaje" => "Escribe un correo electrónico válido."]);
    exit;
}

if (strlen($contrasena) < 6) {
    echo json_encode(["ok" => false, "mensaje" => "La contraseña debe tener al menos 6 caracteres."]);
    exit;
}

try {
    $chk = $conexion->prepare("SELECT id FROM administradores WHERE LOWER(correo) = LOWER(?) LIMIT 1");
    $chk->execute([$correo]);
    if ($chk->fetch()) {
        echo json_encode(["ok" => false, "mensaje" => "Ya existe una cuenta registrada con ese correo."]);
        exit;
    }

    $hash = password_hash($contrasena, PASSWORD_DEFAULT);
    $ins = $conexion->prepare("INSERT INTO administradores (nombre, correo, contrasena) VALUES (?, ?, ?)");
    $ins->execute([$nombre, $correo, $hash]);

    $nuevoId = (int)$conexion->lastInsertId();
    $_SESSION["admin_id"] = $nuevoId;
    $_SESSION["admin_nombre"] = $nombre;

    echo json_encode([
        "ok" => true,
        "nombre" => $nombre
    ]);
} catch (Throwable $e) {
    echo json_encode(["ok" => false, "mensaje" => "No se pudo registrar la cuenta en la base de datos."]);
}