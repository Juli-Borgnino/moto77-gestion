import express from 'express';
import db from '../config/database.js';
import { body, validationResult } from 'express-validator';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticateToken);

// Generar número de pedido
const generateOrderNumber = () => {
  const lastOrder = db.prepare('SELECT numero_pedido FROM orders ORDER BY id DESC LIMIT 1').get();
  
  if (!lastOrder) {
    return '00001';
  }
  
  const lastNumber = parseInt(lastOrder.numero_pedido);
  return String(lastNumber + 1).padStart(5, '0');
};

// GET - Listar pedidos
router.get('/', (req, res) => {
  try {
    const { page = 1, limit = 30, estado = '', search = '' } = req.query;
    const offset = (page - 1) * limit;
    
    let whereConditions = [];
    let params = [];

    // Filtro por estado
    if (estado) {
      whereConditions.push('o.estado = ?');
      params.push(estado);
    }

    // Búsqueda por número de pedido o cliente
    if (search) {
      whereConditions.push('(o.numero_pedido LIKE ? OR c.nombre LIKE ?)');
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm);
    }

    const whereClause = whereConditions.length > 0 
      ? 'WHERE ' + whereConditions.join(' AND ')
      : '';

    // Contar total
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM orders o
      JOIN clients c ON o.client_id = c.id
      ${whereClause}
    `;
    const { total } = db.prepare(countQuery).get(...params);

    // Obtener pedidos con información del cliente
    const query = `
      SELECT 
        o.*,
        c.nombre as client_nombre,
        c.telefono as client_telefono,
        c.cuit as client_cuit,
        COUNT(oi.id) as items_count
      FROM orders o
      JOIN clients c ON o.client_id = c.id
      LEFT JOIN order_items oi ON o.id = oi.order_id
      ${whereClause}
      GROUP BY o.id
      ORDER BY o.created_at DESC
      LIMIT ? OFFSET ?
    `;
    
    const orders = db.prepare(query).all(...params, limit, offset);

    res.json({
      orders,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Error obteniendo pedidos:', error);
    res.status(500).json({ error: 'Error obteniendo pedidos' });
  }
});

// GET - Obtener pedido por ID con items
router.get('/:id', (req, res) => {
  try {
    // Obtener pedido con info del cliente
    const order = db.prepare(`
      SELECT 
        o.*,
        c.nombre as client_nombre,
        c.telefono as client_telefono,
        c.cuit as client_cuit,
        c.direccion as client_direccion
      FROM orders o
      JOIN clients c ON o.client_id = c.id
      WHERE o.id = ?
    `).get(req.params.id);
    
    if (!order) {
      return res.status(404).json({ error: 'Pedido no encontrado' });
    }

    // Obtener items del pedido
    const items = db.prepare(`
      SELECT 
        oi.*,
        p.codigo,
        p.nombre,
        p.marca
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      WHERE oi.order_id = ?
    `).all(req.params.id);

    res.json({
      ...order,
      items
    });

  } catch (error) {
    console.error('Error obteniendo pedido:', error);
    res.status(500).json({ error: 'Error obteniendo pedido' });
  }
});

// POST - Crear pedido
router.post('/', [
  body('client_id').isInt().withMessage('Cliente requerido'),
  body('items').isArray({ min: 1 }).withMessage('Debe incluir al menos un producto'),
  body('items.*.product_id').isInt(),
  body('items.*.cantidad').isInt({ min: 1 }),
  body('items.*.precio_unitario').isFloat({ min: 0 })
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { client_id, items, notas } = req.body;

  try {
    // Verificar que el cliente existe
    const client = db.prepare('SELECT id FROM clients WHERE id = ?').get(client_id);
    
    if (!client) {
      return res.status(404).json({ error: 'Cliente no encontrado' });
    }

    // Verificar stock de todos los productos
    for (const item of items) {
      const product = db.prepare('SELECT id, stock, nombre FROM products WHERE id = ?').get(item.product_id);
      
      if (!product) {
        return res.status(404).json({ error: `Producto con ID ${item.product_id} no encontrado` });
      }

      if (product.stock < item.cantidad) {
        return res.status(400).json({ 
          error: `Stock insuficiente para ${product.nombre}. Disponible: ${product.stock}, Solicitado: ${item.cantidad}` 
        });
      }
    }

    // Calcular total
    const total = items.reduce((sum, item) => sum + (item.cantidad * item.precio_unitario), 0);

    // Generar número de pedido
    const numero_pedido = generateOrderNumber();

    // Iniciar transacción
    const insertOrder = db.transaction(() => {
      // Insertar pedido
      const orderResult = db.prepare(`
        INSERT INTO orders (numero_pedido, client_id, total, estado, notas)
        VALUES (?, ?, ?, 'pendiente', ?)
      `).run(numero_pedido, client_id, total, notas || '');

      const orderId = orderResult.lastInsertRowid;

      // Insertar items y actualizar stock
      const insertItem = db.prepare(`
        INSERT INTO order_items (order_id, product_id, cantidad, precio_unitario, subtotal)
        VALUES (?, ?, ?, ?, ?)
      `);

      const updateStock = db.prepare(`
        UPDATE products SET stock = stock - ? WHERE id = ?
      `);

      for (const item of items) {
        const subtotal = item.cantidad * item.precio_unitario;
        insertItem.run(orderId, item.product_id, item.cantidad, item.precio_unitario, subtotal);
        updateStock.run(item.cantidad, item.product_id);
      }

      return orderId;
    });

    const orderId = insertOrder();

    // Obtener pedido completo con items
    const newOrder = db.prepare(`
      SELECT 
        o.*,
        c.nombre as client_nombre,
        c.telefono as client_telefono,
        c.cuit as client_cuit
      FROM orders o
      JOIN clients c ON o.client_id = c.id
      WHERE o.id = ?
    `).get(orderId);

    const orderItems = db.prepare(`
      SELECT 
        oi.*,
        p.codigo,
        p.nombre,
        p.marca
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      WHERE oi.order_id = ?
    `).all(orderId);

    res.status(201).json({
      ...newOrder,
      items: orderItems
    });

  } catch (error) {
    console.error('Error creando pedido:', error);
    res.status(500).json({ error: 'Error creando pedido' });
  }
});

// PUT - Actualizar estado de pedido
router.put('/:id/status', [
  body('estado').isIn(['pendiente', 'entregado', 'cancelado']).withMessage('Estado inválido')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { estado } = req.body;
  const orderId = req.params.id;

  try {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    
    if (!order) {
      return res.status(404).json({ error: 'Pedido no encontrado' });
    }

    // Si se cancela un pedido, devolver stock
    if (estado === 'cancelado' && order.estado !== 'cancelado') {
      const items = db.prepare('SELECT product_id, cantidad FROM order_items WHERE order_id = ?').all(orderId);
      
      const updateStock = db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?');
      
      for (const item of items) {
        updateStock.run(item.cantidad, item.product_id);
      }
    }

    db.prepare('UPDATE orders SET estado = ? WHERE id = ?').run(estado, orderId);

    const updatedOrder = db.prepare(`
      SELECT 
        o.*,
        c.nombre as client_nombre,
        c.telefono as client_telefono
      FROM orders o
      JOIN clients c ON o.client_id = c.id
      WHERE o.id = ?
    `).get(orderId);

    res.json(updatedOrder);

  } catch (error) {
    console.error('Error actualizando estado:', error);
    res.status(500).json({ error: 'Error actualizando estado del pedido' });
  }
});

// DELETE - Cancelar pedido
router.delete('/:id', (req, res) => {
  try {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    
    if (!order) {
      return res.status(404).json({ error: 'Pedido no encontrado' });
    }

    // Devolver stock
    const items = db.prepare('SELECT product_id, cantidad FROM order_items WHERE order_id = ?').all(req.params.id);
    
    const updateStock = db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?');
    
    for (const item of items) {
      updateStock.run(item.cantidad, item.product_id);
    }

    // Eliminar pedido (los items se eliminan automáticamente por CASCADE)
    db.prepare('DELETE FROM orders WHERE id = ?').run(req.params.id);

    res.json({ message: 'Pedido cancelado y stock devuelto' });

  } catch (error) {
    console.error('Error cancelando pedido:', error);
    res.status(500).json({ error: 'Error cancelando pedido' });
  }
});

// GET - Estadísticas de pedidos
router.get('/stats/summary', (req, res) => {
  try {
    const stats = {
      total: db.prepare('SELECT COUNT(*) as count FROM orders').get().count,
      pendientes: db.prepare("SELECT COUNT(*) as count FROM orders WHERE estado = 'pendiente'").get().count,
      entregados: db.prepare("SELECT COUNT(*) as count FROM orders WHERE estado = 'entregado'").get().count,
      cancelados: db.prepare("SELECT COUNT(*) as count FROM orders WHERE estado = 'cancelado'").get().count,
      totalVentas: db.prepare("SELECT SUM(total) as sum FROM orders WHERE estado != 'cancelado'").get().sum || 0
    };

    res.json(stats);

  } catch (error) {
    console.error('Error obteniendo estadísticas:', error);
    res.status(500).json({ error: 'Error obteniendo estadísticas' });
  }
});

export default router;
