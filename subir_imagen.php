<?php
header("Content-Type: application/json; charset=utf-8");

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode(["ok" => false, "error" => "Método no permitido"]);
    exit;
}

if (!isset($_FILES["imagen"]) || $_FILES["imagen"]["error"] !== UPLOAD_ERR_OK) {
    http_response_code(400);
    echo json_encode(["ok" => false, "error" => "No se recibió ninguna imagen válida"]);
    exit;
}

$archivo = $_FILES["imagen"];
$pesoMaximo = 5 * 1024 * 1024; // 5 MB

if ($archivo["size"] > $pesoMaximo) {
    http_response_code(400);
    echo json_encode(["ok" => false, "error" => "La imagen supera los 5 MB"]);
    exit;
}

$finfo = new finfo(FILEINFO_MIME_TYPE);
$mime = $finfo->file($archivo["tmp_name"]);

$permitidos = [
    "image/jpeg" => "jpg",
    "image/png"  => "png",
    "image/webp" => "webp"
];

if (!isset($permitidos[$mime])) {
    http_response_code(400);
    echo json_encode(["ok" => false, "error" => "Solo se permiten imágenes JPG, PNG o WEBP"]);
    exit;
}

$carpetaDestino = __DIR__ . DIRECTORY_SEPARATOR . "uploads";
if (!is_dir($carpetaDestino)) {
    mkdir($carpetaDestino, 0775, true);
}

$nombreUnico = "img_" . date("Ymd_His") . "_" . bin2hex(random_bytes(4)) . "." . $permitidos[$mime];
$rutaFisica = $carpetaDestino . DIRECTORY_SEPARATOR . $nombreUnico;

if (!move_uploaded_file($archivo["tmp_name"], $rutaFisica)) {
    http_response_code(500);
    echo json_encode(["ok" => false, "error" => "No se pudo guardar la imagen en el servidor"]);
    exit;
}

echo json_encode([
    "ok" => true,
    "archivo" => $nombreUnico,
    "url" => "uploads/" . $nombreUnico
]);