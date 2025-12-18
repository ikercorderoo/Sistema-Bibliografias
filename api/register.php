<?php
header('Content-Type: application/json; charset=utf-8');
session_start();

$input = json_decode(file_get_contents('php://input'), true);

if (!$input || !isset($input['name']) || !isset($input['username']) || !isset($input['password'])) {
    http_response_code(400);
    echo json_encode(['error' => 'Datos incompletos']);
    exit;
}

$name = trim($input['name']);
$username = trim($input['username']);
$password = $input['password'];

if (strlen($password) < 4) {
    http_response_code(400);
    echo json_encode(['error' => 'La contraseña debe tener al menos 4 caracteres']);
    exit;
}

// Conexión a la base de datos
$host = 'localhost';
$dbname = 'sistema_bibliografic';
$user = 'root';
$pass = '';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $user, $pass);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Error de conexión']);
    exit;
}

// Verificar si el usuario ya existe
$stmt = $pdo->prepare("SELECT id FROM users WHERE username = ?");
$stmt->execute([$username]);
if ($stmt->fetch()) {
    http_response_code(409);
    echo json_encode(['error' => 'Nombre de usuario ya existe']);
    exit;
}

// Registrar usuario
$hashed = password_hash($password, PASSWORD_ARGON2ID);
$stmt = $pdo->prepare("INSERT INTO users (name, username, password) VALUES (?, ?, ?)");
if ($stmt->execute([$name, $username, $hashed])) {
    echo json_encode(['message' => 'Usuario creado con éxito']);
} else {
    http_response_code(500);
    echo json_encode(['error' => 'Error al registrar']);
}
?>