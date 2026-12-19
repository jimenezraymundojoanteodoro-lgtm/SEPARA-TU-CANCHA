<?php
require_once "app.php"; // Tu archivo donde ya tienes $conexion

$nombre = "Administrador Sullana";
$correo = "admin@separatucancha.com";
$clave  = "admin123"; // Esta será tu contraseña para entrar

$hash = password_hash($clave, PASSWORD_DEFAULT);

$stmt = $conexion->prepare("INSERT INTO administradores (nombre, correo, contrasena) VALUES (?, ?, ?)");
$stmt->execute([$nombre, $correo, $hash]);

echo "¡Administrador creado con éxito!<br>Correo: $correo<br>Clave: $clave";
?>