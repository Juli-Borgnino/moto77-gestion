import express from 'express';
import db from '../config/database.js';
import { body, validationResult } from 'express-validator';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticateToken);

// GET - Listar clientes
router.get('/', (req, res) => {
  try {
    const { page = 1, limit = 30, search = '' } = req.query;
    const offset = (page - 1) * limit;
    
    let whereClause = '';
    let params = [];

    if (search) {
      whereClause = 'WHERE nombre LIKE ? OR cuit LIKE ? OR telefono LIKE ?';
      const searchTerm = `%${search}%`;
      params = [searchTerm, searchTerm, searchTerm];
    }

    // Contar total
    const countQuery = `SELECT COUNT(*) as total FROM clients ${whereClause}`;
    const { total } = db.prepare(countQuery).get(...params);

    // Obtener clientes con contador de pedidos
    const query = `
      SELECT 
        c.*,
        COUNT(o.id) as total_pedidos
      FROM clients c
      LEFT JOIN orders o ON c.id = o.client_id
      ${whereClause}
      GROUP BY c.id
      ORDER BY c.nombre ASC
      LIMIT ? OFFSET ?
    `;
    
    const clients = db.prepare(query).all(...params, limit, offset);

    res.json({
      clients,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Error obteniendo clientes:', error);
    res.status(500).json({ error: 'Error obteniendo clientes' });
  }
});

// GET - Obtener cliente por ID
router.get('/:id', (req, res) => {
  try {
    const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(req.params.id);
    
    if (!client) {
      return res.status(404).json({ error: 'Cliente no encontrado' });
    }

    res.json(client);
  } catch (error) {
    console.error('Error obteniendo cliente:', error);
    res.status(500).json({ error: 'Error obteniendo cliente' });
  }
});

// GET - Historial de pedidos de un cliente
router.get('/:id/orders', (req, res) => {
  try {
    const orders = db.prepare(`
      SELECT 
        o.*,
        COUNT(oi.id) as items_count
      FROM orders o
      LEFT JOIN order_items oi ON o.id = oi.order_id
      WHERE o.client_id = ?
      GROUP BY o.id
      ORDER BY o.created_at DESC
    `).all(req.params.id);

    res.json(orders);

  } catch (error) {
    console.error('Error obteniendo historial:', error);
    res.status(500).json({ error: 'Error obteniendo historial de pedidos' });
  }
});

// POST - Crear cliente
router.post('/', [
  body('nombre').trim().notEmpty().withMessage('Nombre requerido'),
  body('telefono').optional().trim(),
  body('cuit').optional().trim()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { nombre, cuit, telefono, email, direccion, notas } = req.body;

  try {
    const result = db.prepare(`
      INSERT INTO clients (nombre, cuit, telefono, email, direccion, notas)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(nombre, cuit || '', telefono || '', email || '', direccion || '', notas || '');

    const newClient = db.prepare('SELECT * FROM clients WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json(newClient);

  } catch (error) {
    console.error('Error creando cliente:', error);
    res.status(500).json({ error: 'Error creando cliente' });
  }
});

// PUT - Actualizar cliente
router.put('/:id', [
  body('nombre').optional().trim().notEmpty()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { nombre, cuit, telefono, email, direccion, notas } = req.body;
  const clientId = req.params.id;

  try {
    const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(clientId);
    
    if (!client) {
      return res.status(404).json({ error: 'Cliente no encontrado' });
    }

    db.prepare(`
      UPDATE clients 
      SET nombre = ?, cuit = ?, telefono = ?, email = ?, direccion = ?, notas = ?
      WHERE id = ?
    `).run(
      nombre || client.nombre,
      cuit !== undefined ? cuit : client.cuit,
      telefono !== undefined ? telefono : client.telefono,
      email !== undefined ? email : client.email,
      direccion !== undefined ? direccion : client.direccion,
      notas !== undefined ? notas : client.notas,
      clientId
    );

    const updatedClient = db.prepare('SELECT * FROM clients WHERE id = ?').get(clientId);

    res.json(updatedClient);

  } catch (error) {
    console.error('Error actualizando cliente:', error);
    res.status(500).json({ error: 'Error actualizando cliente' });
  }
});

// DELETE - Eliminar cliente
router.delete('/:id', (req, res) => {
  try {
    const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(req.params.id);
    
    if (!client) {
      return res.status(404).json({ error: 'Cliente no encontrado' });
    }

    // Verificar si tiene pedidos
    const hasOrders = db.prepare('SELECT COUNT(*) as count FROM orders WHERE client_id = ?').get(req.params.id);
    
    if (hasOrders.count > 0) {
      return res.status(400).json({ 
        error: 'No se puede eliminar el cliente porque tiene pedidos asociados' 
      });
    }

    db.prepare('DELETE FROM clients WHERE id = ?').run(req.params.id);

    res.json({ message: 'Cliente eliminado correctamente' });

  } catch (error) {
    console.error('Error eliminando cliente:', error);
    res.status(500).json({ error: 'Error eliminando cliente' });
  }
});

export default router;
