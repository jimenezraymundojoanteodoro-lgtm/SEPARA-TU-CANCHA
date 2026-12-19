<?php
session_start();
header("Content-Type: application/json; charset=UTF-8");
require_once "app.php";

$raw = file_get_contents("php://input");
$datos = json_decode($raw, true);
if (!is_array($datos)) {
    $datos = $_POST;
}

$accion = $datos["accion"] ?? "login";

if ($accion === "estado") {
    if (!empty($_SESSION["admin_id"])) {
        echo json_encode([
            "logueado" => true,
            "id" => (int)$_SESSION["admin_id"],
            "nombre" => $_SESSION["admin_nombre"] ?? "Administrador"
        ]);
    } else {
        echo json_encode(["logueado" => false]);
    }
    exit;
}

if ($accion === "logout") {
    $_SESSION = [];
    if (ini_get("session.use_cookies")) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            "",
            time() - 42000,
            $params["path"],
            $params["domain"],
            $params["secure"],
            $params["httponly"]
        );
    }
    session_destroy();
    echo json_encode(["ok" => true]);
    exit;
}

$correo = strtolower(trim($datos["correo"] ?? ""));
$contrasena = (string)($datos["contrasena"] ?? "");

if ($correo === "" || $contrasena === "") {
    echo json_encode(["ok" => false, "mensaje" => "Completa tu correo y contraseña."]);
    exit;
}

try {
    $stmt = $conexion->prepare("SELECT id, nombre, correo, contrasena FROM administradores WHERE LOWER(correo) = LOWER(?) LIMIT 1");
    $stmt->execute([$correo]);
    $admin = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($admin && password_verify($contrasena, $admin["contrasena"])) {
        $_SESSION["admin_id"] = (int)$admin["id"];
        $_SESSION["admin_nombre"] = $admin["nombre"];
        echo json_encode([
            "ok" => true,
            "nombre" => $admin["nombre"]
        ]);
    } else {
        echo json_encode([
            "ok" => false,
            "mensaje" => "Correo o contraseña incorrectos."
        ]);
    }
} catch (Throwable $e) {
    echo json_encode([
        "ok" => false,
        "mensaje" => "Error al consultar la base de datos."
    ]);
}