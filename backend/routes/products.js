import express from 'express';
import db from '../config/database.js';
import { body, validationResult } from 'express-validator';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Todas las rutas requieren autenticación
router.use(authenticateToken);

// GET - Listar productos con filtros y búsqueda
router.get('/', (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 30, 
      search = '', 
      categoria = '', 
      estado = '',
      stockCero = false,
      stockBajo = false
    } = req.query;

    const offset = (page - 1) * limit;
    
    let whereConditions = [];
    let params = [];

    // Búsqueda por código o nombre
    if (search) {
      whereConditions.push('(codigo LIKE ? OR nombre LIKE ? OR marca LIKE ?)');
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    // Filtro por categoría
    if (categoria) {
      whereConditions.push('categoria = ?');
      params.push(categoria);
    }

    // Filtro por estado
    if (estado) {
      whereConditions.push('estado = ?');
      params.push(estado);
    }

    // Filtro stock cero
    if (stockCero === 'true') {
      whereConditions.push('stock = 0');
    }

    // Filtro stock bajo (menos de 5)
    if (stockBajo === 'true') {
      whereConditions.push('stock > 0 AND stock < 5');
    }

    const whereClause = whereConditions.length > 0 
      ? 'WHERE ' + whereConditions.join(' AND ')
      : '';

    // Contar total de productos
    const countQuery = `SELECT COUNT(*) as total FROM products ${whereClause}`;
    const { total } = db.prepare(countQuery).get(...params);

    // Obtener productos paginados
    const query = `
      SELECT * FROM products 
      ${whereClause}
      ORDER BY nombre ASC
      LIMIT ? OFFSET ?
    `;
    
    const products = db.prepare(query).all(...params, limit, offset);

    res.json({
      products,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Error obteniendo productos:', error);
    res.status(500).json({ error: 'Error obteniendo productos' });
  }
});

// GET - Obtener producto por ID
router.get('/:id', (req, res) => {
  try {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    
    if (!product) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }

    res.json(product);
  } catch (error) {
    console.error('Error obteniendo producto:', error);
    res.status(500).json({ error: 'Error obteniendo producto' });
  }
});

// POST - Crear producto
router.post('/', [
  body('codigo').trim().notEmpty().withMessage('Código requerido'),
  body('nombre').trim().notEmpty().withMessage('Nombre requerido'),
  body('stock').isInt({ min: 0 }).withMessage('Stock debe ser un número positivo'),
  body('precio').isFloat({ min: 0 }).withMessage('Precio debe ser un número positivo')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { codigo, nombre, marca, categoria, stock, precio, estado } = req.body;

  try {
    // Verificar que el código no exista
    const existing = db.prepare('SELECT id FROM products WHERE codigo = ?').get(codigo);
    
    if (existing) {
      return res.status(400).json({ error: 'Ya existe un producto con ese código' });
    }

    const result = db.prepare(`
      INSERT INTO products (codigo, nombre, marca, categoria, stock, precio, estado)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(codigo, nombre, marca || '', categoria || '', stock || 0, precio || 0, estado || 'disponible');

    const newProduct = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json(newProduct);

  } catch (error) {
    console.error('Error creando producto:', error);
    res.status(500).json({ error: 'Error creando producto' });
  }
});

// PUT - Actualizar producto
router.put('/:id', [
  body('nombre').optional().trim().notEmpty(),
  body('stock').optional().isInt({ min: 0 }),
  body('precio').optional().isFloat({ min: 0 })
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { nombre, marca, categoria, stock, precio, estado } = req.body;
  const productId = req.params.id;

  try {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
    
    if (!product) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }

    db.prepare(`
      UPDATE products 
      SET nombre = ?, marca = ?, categoria = ?, stock = ?, precio = ?, estado = ?
      WHERE id = ?
    `).run(
      nombre || product.nombre,
      marca !== undefined ? marca : product.marca,
      categoria || product.categoria,
      stock !== undefined ? stock : product.stock,
      precio !== undefined ? precio : product.precio,
      estado || product.estado,
      productId
    );

    const updatedProduct = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);

    res.json(updatedProduct);

  } catch (error) {
    console.error('Error actualizando producto:', error);
    res.status(500).json({ error: 'Error actualizando producto' });
  }
});

// DELETE - Eliminar producto
router.delete('/:id', (req, res) => {
  try {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    
    if (!product) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }

    // Verificar si el producto está en algún pedido
    const inOrders = db.prepare('SELECT COUNT(*) as count FROM order_items WHERE product_id = ?').get(req.params.id);
    
    if (inOrders.count > 0) {
      return res.status(400).json({ 
        error: 'No se puede eliminar el producto porque está en pedidos existentes' 
      });
    }

    db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);

    res.json({ message: 'Producto eliminado correctamente' });

  } catch (error) {
    console.error('Error eliminando producto:', error);
    res.status(500).json({ error: 'Error eliminando producto' });
  }
});

// GET - Estadísticas de productos
router.get('/stats/summary', (req, res) => {
  try {
    const stats = {
      total: db.prepare('SELECT COUNT(*) as count FROM products').get().count,
      stockCero: db.prepare('SELECT COUNT(*) as count FROM products WHERE stock = 0').get().count,
      stockBajo: db.prepare('SELECT COUNT(*) as count FROM products WHERE stock > 0 AND stock < 5').get().count,
      categorias: db.prepare('SELECT categoria, COUNT(*) as count FROM products GROUP BY categoria').all()
    };

    res.json(stats);

  } catch (error) {
    console.error('Error obteniendo estadísticas:', error);
    res.status(500).json({ error: 'Error obteniendo estadísticas' });
  }
});

// GET - Categorías únicas
router.get('/meta/categories', (req, res) => {
  try {
    const categories = db.prepare(`
      SELECT DISTINCT categoria 
      FROM products 
      WHERE categoria IS NOT NULL AND categoria != ''
      ORDER BY categoria
    `).all();

    res.json(categories.map(c => c.categoria));

  } catch (error) {
    console.error('Error obteniendo categorías:', error);
    res.status(500).json({ error: 'Error obteniendo categorías' });
  }
});

// GET - Marcas únicas
router.get('/meta/brands', (req, res) => {
  try {
    const brands = db.prepare(`
      SELECT DISTINCT marca 
      FROM products 
      WHERE marca IS NOT NULL AND marca != ''
      ORDER BY marca
    `).all();

    res.json(brands.map(b => b.marca));

  } catch (error) {
    console.error('Error obteniendo marcas:', error);
    res.status(500).json({ error: 'Error obteniendo marcas' });
  }
});

export default router;
