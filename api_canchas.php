<?php
session_start();
header("Content-Type: application/json; charset=UTF-8");
require_once "app.php";

$raw = file_get_contents("php://input");
$datos = json_decode($raw, true);
if (!is_array($datos)) {
    $datos = $_POST;
}

$accion = $datos["accion"] ?? $_GET["accion"] ?? "listar_publico";

try {
    if ($accion === "listar_publico") {
        $stmt = $conexion->query("
            SELECT id, administrador_id, nombre, zona, tipo, direccion, precio_hora,
                   hora_inicio, hora_fin, logo_url, qr_url, monto_adelanto,
                   acepta_pago_total, acepta_adelanto, acepta_despues,
                   caracteristicas, descripcion
            FROM canchas
            ORDER BY id DESC
        ");
        $canchas = $stmt->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode(["ok" => true, "canchas" => $canchas]);
        exit;
    }

    if (empty($_SESSION["admin_id"])) {
        http_response_code(401);
        echo json_encode(["ok" => false, "mensaje" => "Debes iniciar sesión como administrador."]);
        exit;
    }

    $adminId = (int)$_SESSION["admin_id"];

    if ($accion === "mis_canchas") {
        $stmt = $conexion->prepare("
            SELECT id, administrador_id, nombre, zona, tipo, direccion, precio_hora,
                   hora_inicio, hora_fin, logo_url, qr_url, monto_adelanto,
                   acepta_pago_total, acepta_adelanto, acepta_despues,
                   caracteristicas, descripcion
            FROM canchas
            WHERE administrador_id = ?
            ORDER BY id DESC
        ");
        $stmt->execute([$adminId]);
        echo json_encode(["ok" => true, "canchas" => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        exit;
    }

    if ($accion === "guardar_cancha") {
        $id = isset($datos["id"]) && $datos["id"] !== "" ? (int)$datos["id"] : 0;
        $nombre = trim($datos["nombre"] ?? "");
        $zona = trim($datos["zona"] ?? "Centro");
        $tipo = trim($datos["tipo"] ?? "Fútbol 7");
        $direccion = trim($datos["direccion"] ?? "");
        $precio = (float)($datos["precio_hora"] ?? 0);
        $horaInicio = (int)($datos["hora_inicio"] ?? 8);
        $horaFin = (int)($datos["hora_fin"] ?? 23);
        $logoUrl = trim($datos["logo_url"] ?? "");
        $qrUrl = trim($datos["qr_url"] ?? "");
        $montoAdelanto = max(0, (float)($datos["monto_adelanto"] ?? 20));
        $aceptaTotal = !empty($datos["acepta_pago_total"]) ? 1 : 0;
        $aceptaAdelanto = !empty($datos["acepta_adelanto"]) ? 1 : 0;
        $aceptaDespues = !empty($datos["acepta_despues"]) ? 1 : 0;
        $caracteristicas = trim($datos["caracteristicas"] ?? "");
        $descripcion = trim($datos["descripcion"] ?? "");

        if (!$aceptaTotal && !$aceptaAdelanto && !$aceptaDespues) {
            $aceptaDespues = 1;
        }

        if (mb_strlen($nombre) < 2) {
            echo json_encode(["ok" => false, "mensaje" => "Escribe el nombre de la cancha."]);
            exit;
        }
        if ($precio <= 0) {
            echo json_encode(["ok" => false, "mensaje" => "El precio por hora debe ser mayor a 0."]);
            exit;
        }
        if ($horaInicio < 0 || $horaInicio > 23 || $horaFin < 1 || $horaFin > 24 || $horaFin <= $horaInicio) {
            echo json_encode(["ok" => false, "mensaje" => "Revisa el rango de horas (hora fin debe ser mayor que hora inicio)."]);
            exit;
        }

        if ($id > 0) {
            $chk = $conexion->prepare("SELECT id FROM canchas WHERE id = ? AND administrador_id = ? LIMIT 1");
            $chk->execute([$id, $adminId]);
            if (!$chk->fetch()) {
                echo json_encode(["ok" => false, "mensaje" => "No puedes editar una cancha que no te pertenece."]);
                exit;
            }

            $upd = $conexion->prepare("
                UPDATE canchas
                SET nombre = ?, zona = ?, tipo = ?, direccion = ?, precio_hora = ?,
                    hora_inicio = ?, hora_fin = ?, logo_url = ?, qr_url = ?,
                    monto_adelanto = ?, acepta_pago_total = ?, acepta_adelanto = ?,
                    acepta_despues = ?, caracteristicas = ?, descripcion = ?
                WHERE id = ? AND administrador_id = ?
            ");
            $upd->execute([
                $nombre, $zona, $tipo, $direccion, $precio,
                $horaInicio, $horaFin, $logoUrl, $qrUrl,
                $montoAdelanto, $aceptaTotal, $aceptaAdelanto,
                $aceptaDespues, $caracteristicas, $descripcion,
                $id, $adminId
            ]);
            echo json_encode(["ok" => true, "id" => $id, "mensaje" => "Cancha y perfil actualizados."]);
            exit;
        } else {
            $ins = $conexion->prepare("
                INSERT INTO canchas
                    (administrador_id, nombre, zona, tipo, direccion, precio_hora,
                     hora_inicio, hora_fin, logo_url, qr_url, monto_adelanto,
                     acepta_pago_total, acepta_adelanto, acepta_despues,
                     caracteristicas, descripcion)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ");
            $ins->execute([
                $adminId, $nombre, $zona, $tipo, $direccion, $precio,
                $horaInicio, $horaFin, $logoUrl, $qrUrl, $montoAdelanto,
                $aceptaTotal, $aceptaAdelanto, $aceptaDespues,
                $caracteristicas, $descripcion
            ]);
            echo json_encode([
                "ok" => true,
                "id" => (int)$conexion->lastInsertId(),
                "mensaje" => "Cancha creada en la base de datos."
            ]);
            exit;
        }
    }

    if ($accion === "eliminar_cancha") {
        $id = (int)($datos["id"] ?? 0);
        if ($id <= 0) {
            echo json_encode(["ok" => false, "mensaje" => "ID de cancha no válido."]);
            exit;
        }

        $chk = $conexion->prepare("SELECT id FROM canchas WHERE id = ? AND administrador_id = ? LIMIT 1");
        $chk->execute([$id, $adminId]);
        if (!$chk->fetch()) {
            echo json_encode(["ok" => false, "mensaje" => "No se encontró la cancha o no te pertenece."]);
            exit;
        }

        $conexion->beginTransaction();
        try {
            $delBloqueos = $conexion->prepare("DELETE FROM bloqueos WHERE cancha_id = ?");
            $delBloqueos->execute([$id]);

            $delReservas = $conexion->prepare("DELETE FROM reservas WHERE cancha_id = ?");
            $delReservas->execute([$id]);

            $del = $conexion->prepare("DELETE FROM canchas WHERE id = ? AND administrador_id = ?");
            $del->execute([$id, $adminId]);

            $conexion->commit();
            echo json_encode(["ok" => true, "mensaje" => "Cancha eliminada correctamente."]);
        } catch (Throwable $e) {
            $conexion->rollBack();
            echo json_encode(["ok" => false, "mensaje" => "No se pudo eliminar la cancha: " . $e->getMessage()]);
        }
        exit;
    }

    echo json_encode(["ok" => false, "mensaje" => "Acción no reconocida."]);
} catch (Throwable $e) {
    echo json_encode(["ok" => false, "mensaje" => "Error en el servidor al procesar canchas."]);
}