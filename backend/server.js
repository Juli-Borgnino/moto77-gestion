import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import db, { initDatabase } from './config/database.js';

// Importar rutas
import authRoutes from './routes/auth.js';
import productsRoutes from './routes/products.js';
import clientsRoutes from './routes/clients.js';
import ordersRoutes from './routes/orders.js';
import importRoutes from './routes/import.js';

// Configurar variables de entorno
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Inicializar base de datos
initDatabase();

// Crear usuario admin por defecto si no existe
const createDefaultAdmin = async () => {
  try {
    const existingAdmin = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
    
    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'moto77admin', 10);
      
      db.prepare('INSERT INTO users (username, password, role) VALUES (?, ?, ?)').run(
        'admin',
        hashedPassword,
        'admin'
      );
      
      console.log('✅ Usuario admin creado');
      console.log(`   Usuario: admin`);
      console.log(`   Contraseña: ${process.env.ADMIN_PASSWORD || 'moto77admin'}`);
    }
  } catch (error) {
    console.error('Error creando usuario admin:', error);
  }
};

createDefaultAdmin();

// Rutas
app.use('/api/auth', authRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/clients', clientsRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/import', importRoutes);

// Ruta de health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'MOTO77 Gestión API',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// Ruta raíz
app.get('/', (req, res) => {
  res.json({
    message: 'MOTO77 Sistema de Gestión - API',
    version: '1.0.0',
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      products: '/api/products',
      clients: '/api/clients',
      orders: '/api/orders',
      import: '/api/import'
    }
  });
});

// Manejo de rutas no encontradas
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Manejo de errores global
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({ 
    error: 'Error interno del servidor',
    message: err.message 
  });
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log('');
  console.log('╔════════════════════════════════════════╗');
  console.log('║   🏍️  MOTO77 GESTIÓN - API Server    ║');
  console.log('╚════════════════════════════════════════╝');
  console.log('');
  console.log(`🚀 Servidor corriendo en puerto ${PORT}`);
  console.log(`🌐 URL: http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
  console.log('');
  console.log('✅ Base de datos inicializada');
  console.log('✅ Rutas configuradas');
  console.log('');
  console.log('Presiona Ctrl+C para detener el servidor');
  console.log('');
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Cerrando servidor...');
  db.close();
  process.exit(0);
});

export default app;
