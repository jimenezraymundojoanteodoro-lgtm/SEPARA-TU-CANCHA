<?php
header("Content-Type: application/json; charset=UTF-8");
require_once "app.php";

$raw = file_get_contents("php://input");
$datos = json_decode($raw, true);
if (!is_array($datos)) {
    $datos = $_POST;
}

$canchaId = (int)($datos["cancha_id"] ?? 0);
$nombreCliente = trim($datos["nombre_cliente"] ?? "");
$telefono = trim($datos["telefono"] ?? "");
$fecha = trim($datos["fecha"] ?? "");
$horaInicio = trim($datos["hora_inicio"] ?? "");
$horaFin = trim($datos["hora_fin"] ?? "");

$modalidadPago = trim($datos["modalidad_pago"] ?? "despues");
$comprobanteUrl = trim($datos["comprobante_url"] ?? "");

$modalidadesPermitidas = ["total", "adelanto", "despues"];
if (!in_array($modalidadPago, $modalidadesPermitidas, true)) {
    $modalidadPago = "despues";
}

if ($canchaId <= 0 || mb_strlen($nombreCliente) < 3 || !preg_match('/^9\d{8}$/', $telefono) || $fecha === "" || $horaInicio === "" || $horaFin === "") {
    echo json_encode(["ok" => false, "mensaje" => "Completa todos los datos de la reserva correctamente."]);
    exit;
}

// Si eligió pago total o adelanto y subió comprobante, lo marcamos como pendiente_verificacion
$estadoPago = ($modalidadPago === "despues")
    ? "pendiente_despues"
    : ($comprobanteUrl !== "" ? "por_verificar" : "pendiente");

try {
    $sql = "INSERT INTO reservas
                (cancha_id, nombre_cliente, telefono, fecha, hora_inicio, hora_fin, estado, modalidad_pago, comprobante_url, estado_pago)
            VALUES (?, ?, ?, ?, ?, ?, 'Pendiente', ?, ?, ?)";
    $stmt = $conexion->prepare($sql);
    $stmt->execute([
        $canchaId,
        $nombreCliente,
        $telefono,
        $fecha,
        $horaInicio,
        $horaFin,
        $modalidadPago,
        $comprobanteUrl !== "" ? $comprobanteUrl : null,
        $estadoPago
    ]);

    echo json_encode([
        "ok" => true,
        "id" => (int)$conexion->lastInsertId(),
        "modalidad_pago" => $modalidadPago,
        "estado_pago" => $estadoPago,
        "mensaje" => "Reserva guardada en la base de datos."
    ]);
} catch (Throwable $e) {
    echo json_encode(["ok" => false, "mensaje" => "No se pudo guardar la reserva en MySQL."]);
}