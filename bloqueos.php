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

function sumarUnaHoraSql(string $horaStr): string {
    $horaLimpia = substr(trim($horaStr), 0, 5);
    $partes = explode(":", $horaLimpia);
    $h = isset($partes[0]) ? (int)$partes[0] : 0;
    $siguiente = min(24, max(0, $h + 1));
    return sprintf("%02d:00:00", $siguiente);
}

try {
    if ($accion === "listar_publico") {
        $stmt = $conexion->query("
            SELECT id, cancha_id, fecha, hora_inicio, hora_fin, motivo
            FROM bloqueos
            ORDER BY fecha ASC, hora_inicio ASC
        ");
        echo json_encode(["ok" => true, "bloqueos" => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        exit;
    }

    if (empty($_SESSION["admin_id"])) {
        http_response_code(401);
        echo json_encode(["ok" => false, "mensaje" => "Debes iniciar sesión como administrador."]);
        exit;
    }

    $adminId = (int)$_SESSION["admin_id"];

    if ($accion === "mis_bloqueos") {
        $stmt = $conexion->prepare("
            SELECT b.id, b.cancha_id, b.fecha, b.hora_inicio, b.hora_fin, b.motivo
            FROM bloqueos b
            INNER JOIN canchas c ON c.id = b.cancha_id
            WHERE c.administrador_id = ?
            ORDER BY b.fecha ASC, b.hora_inicio ASC
        ");
        $stmt->execute([$adminId]);
        echo json_encode(["ok" => true, "bloqueos" => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        exit;
    }

    if ($accion === "bloquear") {
        $canchaId = (int)($datos["cancha_id"] ?? 0);
        $fecha = trim($datos["fecha"] ?? "");
        $horaRaw = trim($datos["hora_inicio"] ?? $datos["hora"] ?? "");
        $motivo = trim($datos["motivo"] ?? "Bloqueado por administrador");

        if ($canchaId <= 0 || $fecha === "" || $horaRaw === "") {
            echo json_encode(["ok" => false, "mensaje" => "Elige una cancha, una fecha y una hora."]);
            exit;
        }

        $chk = $conexion->prepare("SELECT id FROM canchas WHERE id = ? AND administrador_id = ? LIMIT 1");
        $chk->execute([$canchaId, $adminId]);
        if (!$chk->fetch()) {
            echo json_encode(["ok" => false, "mensaje" => "Solo puedes bloquear horarios de tus propias canchas."]);
            exit;
        }

        $horaInicioSql = sprintf("%02d:00:00", (int)substr($horaRaw, 0, 2));
        $horaFinSql = sumarUnaHoraSql($horaRaw);

        $dup = $conexion->prepare("
            SELECT id FROM bloqueos
            WHERE cancha_id = ? AND fecha = ? AND hora_inicio = ?
            LIMIT 1
        ");
        $dup->execute([$canchaId, $fecha, $horaInicioSql]);
        if ($dup->fetch()) {
            echo json_encode(["ok" => false, "mensaje" => "Ese horario ya está bloqueado en esta cancha."]);
            exit;
        }

        $ins = $conexion->prepare("
            INSERT INTO bloqueos (cancha_id, fecha, hora_inicio, hora_fin, motivo)
            VALUES (?, ?, ?, ?, ?)
        ");
        $ins->execute([$canchaId, $fecha, $horaInicioSql, $horaFinSql, $motivo]);

        echo json_encode([
            "ok" => true,
            "id" => (int)$conexion->lastInsertId(),
            "mensaje" => "Horario guardado en la base de datos."
        ]);
        exit;
    }

    if ($accion === "quitar_bloqueo") {
        $id = (int)($datos["id"] ?? 0);
        if ($id <= 0) {
            echo json_encode(["ok" => false, "mensaje" => "ID de bloqueo no válido."]);
            exit;
        }

        $del = $conexion->prepare("
            DELETE b FROM bloqueos b
            INNER JOIN canchas c ON c.id = b.cancha_id
            WHERE b.id = ? AND c.administrador_id = ?
        ");
        $del->execute([$id, $adminId]);

        echo json_encode(["ok" => true, "mensaje" => "Bloqueo eliminado."]);
        exit;
    }

    echo json_encode(["ok" => false, "mensaje" => "Acción no reconocida."]);
} catch (Throwable $e) {
    echo json_encode(["ok" => false, "mensaje" => "Error en el servidor al gestionar bloqueos."]);
}