import bcrypt from 'bcryptjs';
import Database from 'better-sqlite3';

const db = new Database('./database/moto77.db');

(async () => {
  const hashedPassword = await bcrypt.hash('moto77admin', 10);
  
  try {
    // Borrar usuario anterior si existe
    db.prepare('DELETE FROM users WHERE username = ?').run('admin');
    
    // Crear nuevo
    db.prepare('INSERT INTO users (username, password, role) VALUES (?, ?, ?)').run(
      'admin',
      hashedPassword,
      'admin'
    );
    
    console.log('✅ Usuario admin creado correctamente');
    console.log('   Usuario: admin');
    console.log('   Contraseña: moto77admin');
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
  
  db.close();
})();
