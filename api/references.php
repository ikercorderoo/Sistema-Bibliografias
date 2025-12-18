<?php
header('Content-Type: application/json; charset=utf-8');
session_start();

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'No autenticado']);
    exit;
}

define('DB_ACCESS', true);
include 'db.php';

$user_id = $_SESSION['user_id'];
$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true);

// GET: listar
if ($method === 'GET') {
    $stmt = $pdo->prepare("SELECT * FROM bibliographic_references WHERE user_id = ? ORDER BY created_at DESC");
    $stmt->execute([$user_id]);
    echo json_encode($stmt->fetchAll());
    exit;
}

// POST: crear o actualizar
if ($method === 'POST') {
    if (isset($input['id'])) {
        // UPDATE
        $id = (int)$input['id'];
        $stmt = $pdo->prepare("SELECT id FROM bibliographic_references WHERE id = ? AND user_id = ?");
        $stmt->execute([$id, $user_id]);
        if (!$stmt->fetch()) {
            http_response_code(403);
            echo json_encode(['error' => 'No autorizado']);
            exit;
        }

        $title = trim($input['title']);
        $author = trim($input['author']);
        $year = !empty($input['year']) ? (int)$input['year'] : null;
        $type = in_array($input['type'], ['book','web','article','video']) ? $input['type'] : 'book';
        $url = !empty($input['url']) ? trim($input['url']) : null;

        if ($url && !filter_var($url, FILTER_VALIDATE_URL)) {
            http_response_code(400);
            echo json_encode(['error' => 'URL inválida']);
            exit;
        }

        $stmt = $pdo->prepare("
            UPDATE bibliographic_references
            SET title = ?, author = ?, year = ?, type = ?, url = ?
            WHERE id = ? AND user_id = ?
        ");
        $stmt->execute([$title, $author, $year, $type, $url, $id, $user_id]);
        echo json_encode(['message' => 'Actualizado']);
    } else {
        // CREATE
        $title = trim($input['title']);
        $author = trim($input['author']);
        $year = !empty($input['year']) ? (int)$input['year'] : null;
        $type = in_array($input['type'], ['book','web','article','video']) ? $input['type'] : 'book';
        $url = !empty($input['url']) ? trim($input['url']) : null;

        if ($url && !filter_var($url, FILTER_VALIDATE_URL)) {
            http_response_code(400);
            echo json_encode(['error' => 'URL inválida']);
            exit;
        }

        $stmt = $pdo->prepare("
            INSERT INTO bibliographic_references (user_id, title, author, year, type, url)
            VALUES (?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([$user_id, $title, $author, $year, $type, $url]);
        echo json_encode(['id' => $pdo->lastInsertId(), 'message' => 'Creado']);
    }
    exit;
}

// DELETE
if ($method === 'DELETE') {
    $id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
    if (!$id) {
        http_response_code(400);
        echo json_encode(['error' => 'ID requerido']);
        exit;
    }

    $stmt = $pdo->prepare("DELETE FROM bibliographic_references WHERE id = ? AND user_id = ?");
    $stmt->execute([$id, $user_id]);
    echo json_encode(['message' => 'Eliminado']);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Método no permitido']);
?>