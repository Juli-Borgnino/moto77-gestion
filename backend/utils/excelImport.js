import xlsx from 'xlsx';
import db from '../config/database.js';

export const importProductsFromExcel = (filePath) => {
  try {
    // Leer archivo Excel
    const workbook = xlsx.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    
    // Convertir a JSON
    const data = xlsx.utils.sheet_to_json(sheet);

    if (data.length === 0) {
      throw new Error('El archivo Excel está vacío');
    }

    let imported = 0;
    let updated = 0;
    let errors = [];

    // Preparar statements
    const checkExisting = db.prepare('SELECT id FROM products WHERE codigo = ?');
    const insertProduct = db.prepare(`
      INSERT INTO products (codigo, nombre, marca, categoria, stock, precio, estado)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const updateProduct = db.prepare(`
      UPDATE products 
      SET nombre = ?, marca = ?, categoria = ?, stock = ?, precio = ?, estado = ?
      WHERE codigo = ?
    `);

    // Procesar cada fila
    for (let i = 0; i < data.length; i++) {
      const row = data[i];

      try {
        // Validar campos requeridos (flexible con nombres de columnas)
        const codigo = row['Código'] || row['codigo'] || row['CODIGO'] || row['Codigo'];
        const nombre = row['Nombre'] || row['nombre'] || row['NOMBRE'] || row['Descripción'] || row['descripcion'];
        const marca = row['Marca'] || row['marca'] || row['MARCA'] || '';
        const categoria = row['Categoría'] || row['categoria'] || row['CATEGORIA'] || row['Categoria'] || '';
        const stock = parseInt(row['Stock'] || row['stock'] || row['STOCK'] || 0);
        const precio = parseFloat(row['Precio'] || row['precio'] || row['PRECIO'] || 0);
        const estado = row['Estado'] || row['estado'] || row['ESTADO'] || 'disponible';

        if (!codigo || !nombre) {
          errors.push({ row: i + 2, error: 'Código y nombre son requeridos' });
          continue;
        }

        // Verificar si existe
        const existing = checkExisting.get(codigo);

        if (existing) {
          // Actualizar
          updateProduct.run(nombre, marca, categoria, stock, precio, estado, codigo);
          updated++;
        } else {
          // Insertar nuevo
          insertProduct.run(codigo, nombre, marca, categoria, stock, precio, estado);
          imported++;
        }

      } catch (error) {
        errors.push({ row: i + 2, error: error.message });
      }
    }

    return {
      success: true,
      imported,
      updated,
      total: data.length,
      errors
    };

  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
};
