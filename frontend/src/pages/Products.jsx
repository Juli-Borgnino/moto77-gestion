import { useState, useEffect } from 'react';
import { Search, Package, Upload, Edit2, Trash2, Filter } from 'lucide-react';
import { products as productsApi, importProducts } from '../lib/api';
import toast from 'react-hot-toast';

const Products = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({
    categoria: '',
    stockCero: false,
    stockBajo: false
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 30,
    total: 0,
    totalPages: 0
  });
  const [editingProduct, setEditingProduct] = useState(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    loadProducts();
    loadCategories();
  }, [pagination.page, search, filters]);

  const loadProducts = async () => {
    try {
      setLoading(true);
      const params = {
        page: pagination.page,
        limit: pagination.limit,
        search,
        ...filters
      };
      
      const res = await productsApi.getAll(params);
      setProducts(res.data.products);
      setPagination(res.data.pagination);
    } catch (error) {
      console.error('Error cargando productos:', error);
      toast.error('Error cargando productos');
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      const res = await productsApi.getCategories();
      setCategories(res.data);
    } catch (error) {
      console.error('Error cargando categorías:', error);
    }
  };

  const handleEdit = (product) => {
    setEditingProduct({ ...product });
  };

  const handleSave = async () => {
    try {
      await productsApi.update(editingProduct.id, editingProduct);
      toast.success('Producto actualizado');
      setEditingProduct(null);
      loadProducts();
    } catch (error) {
      toast.error('Error actualizando producto');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar este producto?')) return;
    
    try {
      await productsApi.delete(id);
      toast.success('Producto eliminado');
      loadProducts();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Error eliminando producto');
    }
  };

  const handleImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      toast.loading('Importando productos...');
      const res = await importProducts(file);
      toast.dismiss();
      toast.success(`${res.data.imported} productos importados, ${res.data.updated} actualizados`);
      setShowImportModal(false);
      loadProducts();
    } catch (error) {
      toast.dismiss();
      toast.error(error.response?.data?.error || 'Error importando archivo');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold text-secondary-900">Productos</h1>
          <p className="text-secondary-600 mt-1">{pagination.total} productos totales</p>
        </div>
        <button
          onClick={() => setShowImportModal(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Upload className="w-5 h-5" />
          Importar Excel
        </button>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary-400" />
            <input
              type="text"
              placeholder="Buscar por código, nombre o marca..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-10"
            />
          </div>

          {/* Category filter */}
          <select
            value={filters.categoria}
            onChange={(e) => setFilters({ ...filters, categoria: e.target.value })}
            className="input md:w-48"
          >
            <option value="">Todas las categorías</option>
            {categories.map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>

          {/* Stock filters */}
          <div className="flex gap-2">
            <button
              onClick={() => setFilters({ ...filters, stockCero: !filters.stockCero, stockBajo: false })}
              className={`btn ${filters.stockCero ? 'btn-danger' : 'btn-secondary'}`}
            >
              Stock = 0
            </button>
            <button
              onClick={() => setFilters({ ...filters, stockBajo: !filters.stockBajo, stockCero: false })}
              className={`btn ${filters.stockBajo ? 'bg-yellow-500 text-white' : 'btn-secondary'}`}
            >
              Stock Bajo
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-secondary-50 border-b border-secondary-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-700 uppercase">Código</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-700 uppercase">Nombre</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-700 uppercase">Marca</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-700 uppercase">Stock</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-700 uppercase">Precio</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-700 uppercase">Estado</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-secondary-700 uppercase">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-secondary-200">
              {loading ? (
                <tr>
                  <td colSpan="7" className="px-6 py-12 text-center">
                    <div className="flex justify-center">
                      <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
                    </div>
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-12 text-center text-secondary-600">
                    No se encontraron productos
                  </td>
                </tr>
              ) : (
                products.map(product => (
                  <tr key={product.id} className="hover:bg-secondary-50">
                    <td className="px-6 py-4 text-sm font-medium text-secondary-900">{product.codigo}</td>
                    <td className="px-6 py-4 text-sm text-secondary-900">{product.nombre}</td>
                    <td className="px-6 py-4 text-sm text-secondary-600">{product.marca}</td>
                    <td className="px-6 py-4 text-sm">
                      <span className={`font-medium ${
                        product.stock === 0 ? 'text-red-600' : 
                        product.stock < 5 ? 'text-yellow-600' : 
                        'text-green-600'
                      }`}>
                        {product.stock}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-secondary-900">${product.precio.toLocaleString()}</td>
                    <td className="px-6 py-4 text-sm">
                      <span className={`badge ${
                        product.estado === 'disponible' ? 'badge-success' : 'badge-warning'
                      }`}>
                        {product.estado}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-right space-x-2">
                      <button
                        onClick={() => handleEdit(product)}
                        className="text-primary-600 hover:text-primary-700"
                        title="Editar"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(product.id)}
                        className="text-red-600 hover:text-red-700"
                        title="Eliminar"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-6 py-4 border-t border-secondary-200 flex items-center justify-between">
            <p className="text-sm text-secondary-600">
              Página {pagination.page} de {pagination.totalPages}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setPagination({ ...pagination, page: pagination.page - 1 })}
                disabled={pagination.page === 1}
                className="btn-secondary"
              >
                Anterior
              </button>
              <button
                onClick={() => setPagination({ ...pagination, page: pagination.page + 1 })}
                disabled={pagination.page === pagination.totalPages}
                className="btn-secondary"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setEditingProduct(null)}>
          <div className="bg-white rounded-lg p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-4">Editar Producto</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Nombre</label>
                <input
                  type="text"
                  value={editingProduct.nombre}
                  onChange={(e) => setEditingProduct({ ...editingProduct, nombre: e.target.value })}
                  className="input"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Stock</label>
                <input
                  type="number"
                  value={editingProduct.stock}
                  onChange={(e) => setEditingProduct({ ...editingProduct, stock: parseInt(e.target.value) })}
                  className="input"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Precio</label>
                <input
                  type="number"
                  value={editingProduct.precio}
                  onChange={(e) => setEditingProduct({ ...editingProduct, precio: parseFloat(e.target.value) })}
                  className="input"
                />
              </div>
              <div className="flex gap-2">
                <button onClick={handleSave} className="btn-primary flex-1">Guardar</button>
                <button onClick={() => setEditingProduct(null)} className="btn-secondary flex-1">Cancelar</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowImportModal(false)}>
          <div className="bg-white rounded-lg p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-4">Importar Productos desde Excel</h3>
            <p className="text-sm text-secondary-600 mb-4">
              El archivo debe tener las columnas: Código, Nombre, Marca, Stock, Precio
            </p>
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={handleImport}
              className="input"
            />
            <button
              onClick={() => setShowImportModal(false)}
              className="btn-secondary w-full mt-4"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Products;
