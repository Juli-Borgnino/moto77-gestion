import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, Minus, Trash2, ShoppingCart, UserPlus } from 'lucide-react';
import { products as productsApi, clients as clientsApi, orders as ordersApi } from '../lib/api';
import toast from 'react-hot-toast';

const NewOrder = () => {
  const navigate = useNavigate();
  const [clients, setClients] = useState([]);
  const [selectedClient, setSelectedClient] = useState(null);
  const [productSearch, setProductSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [cart, setCart] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showClientModal, setShowClientModal] = useState(false);
  const [newClient, setNewClient] = useState({ nombre: '', cuit: '', telefono: '' });

  useEffect(() => {
    loadClients();
  }, []);

  useEffect(() => {
    if (productSearch.length >= 2) {
      searchProducts();
    } else {
      setSearchResults([]);
    }
  }, [productSearch]);

  const loadClients = async () => {
    try {
      const res = await clientsApi.getAll({ limit: 100 });
      setClients(res.data.clients);
    } catch (error) {
      console.error('Error cargando clientes:', error);
    }
  };

  const searchProducts = async () => {
    try {
      setSearching(true);
      const res = await productsApi.getAll({ search: productSearch, limit: 10 });
      setSearchResults(res.data.products);
    } catch (error) {
      console.error('Error buscando productos:', error);
    } finally {
      setSearching(false);
    }
  };

  const addToCart = (product) => {
    const existing = cart.find(item => item.product_id === product.id);
    
    if (existing) {
      if (existing.cantidad >= product.stock) {
        toast.error('Stock insuficiente');
        return;
      }
      setCart(cart.map(item =>
        item.product_id === product.id
          ? { ...item, cantidad: item.cantidad + 1 }
          : item
      ));
    } else {
      if (product.stock === 0) {
        toast.error('Producto sin stock');
        return;
      }
      setCart([...cart, {
        product_id: product.id,
        codigo: product.codigo,
        nombre: product.nombre,
        marca: product.marca,
        precio_unitario: product.precio,
        cantidad: 1,
        stock_disponible: product.stock
      }]);
    }
    setProductSearch('');
    setSearchResults([]);
  };

  const updateQuantity = (productId, delta) => {
    setCart(cart.map(item => {
      if (item.product_id === productId) {
        const newQuantity = item.cantidad + delta;
        if (newQuantity <= 0) return item;
        if (newQuantity > item.stock_disponible) {
          toast.error('Stock insuficiente');
          return item;
        }
        return { ...item, cantidad: newQuantity };
      }
      return item;
    }));
  };

  const removeFromCart = (productId) => {
    setCart(cart.filter(item => item.product_id !== productId));
  };

  const calculateTotal = () => {
    return cart.reduce((sum, item) => sum + (item.cantidad * item.precio_unitario), 0);
  };

  const handleCreateClient = async () => {
    if (!newClient.nombre.trim()) {
      toast.error('El nombre es requerido');
      return;
    }

    try {
      const res = await clientsApi.create(newClient);
      toast.success('Cliente creado');
      await loadClients();
      setSelectedClient(res.data);
      setShowClientModal(false);
      setNewClient({ nombre: '', cuit: '', telefono: '' });
    } catch (error) {
      toast.error('Error creando cliente');
    }
  };

  const handleCreateOrder = async () => {
    if (!selectedClient) {
      toast.error('Selecciona un cliente');
      return;
    }

    if (cart.length === 0) {
      toast.error('Agrega productos al pedido');
      return;
    }

    try {
      const orderData = {
        client_id: selectedClient.id,
        items: cart.map(item => ({
          product_id: item.product_id,
          cantidad: item.cantidad,
          precio_unitario: item.precio_unitario
        }))
      };

      const res = await ordersApi.create(orderData);
      toast.success('Pedido creado correctamente');
      navigate(`/orders/${res.data.id}`);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Error creando pedido');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-display font-bold text-secondary-900">Nuevo Pedido</h1>
        <p className="text-secondary-600 mt-1">Crear un nuevo pedido de venta</p>
      </div>

      {/* Client Selection */}
      <div className="card">
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium mb-2">Cliente</label>
            <select
              value={selectedClient?.id || ''}
              onChange={(e) => {
                const client = clients.find(c => c.id === parseInt(e.target.value));
                setSelectedClient(client);
              }}
              className="input"
            >
              <option value="">Seleccionar cliente...</option>
              {clients.map(client => (
                <option key={client.id} value={client.id}>
                  {client.nombre} {client.cuit ? `- ${client.cuit}` : ''}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={() => setShowClientModal(true)}
            className="btn-secondary flex items-center gap-2 mt-6"
          >
            <UserPlus className="w-4 h-4" />
            Nuevo
          </button>
        </div>
        {selectedClient && (
          <div className="mt-4 p-4 bg-primary-50 rounded-lg">
            <p className="font-medium text-primary-900">{selectedClient.nombre}</p>
            {selectedClient.telefono && (
              <p className="text-sm text-primary-700">Tel: {selectedClient.telefono}</p>
            )}
            {selectedClient.cuit && (
              <p className="text-sm text-primary-700">CUIT: {selectedClient.cuit}</p>
            )}
          </div>
        )}
      </div>

      {/* Main Layout - Split Screen */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Product Search */}
        <div className="card">
          <h3 className="font-bold text-lg mb-4">Buscar Productos</h3>
          
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary-400" />
            <input
              type="text"
              placeholder="Buscar por código, nombre o marca..."
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              className="input pl-10"
              autoFocus
            />
          </div>

          {/* Search Results */}
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {searching ? (
              <div className="text-center py-8">
                <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto" />
              </div>
            ) : searchResults.length > 0 ? (
              searchResults.map(product => (
                <div
                  key={product.id}
                  className="p-4 border border-secondary-200 rounded-lg hover:border-primary-500 hover:bg-primary-50 cursor-pointer transition-colors"
                  onClick={() => addToCart(product)}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-secondary-900">
                        {product.codigo} - {product.nombre}
                      </p>
                      <p className="text-sm text-secondary-600">{product.marca}</p>
                      <p className="text-sm text-secondary-600">
                        Stock: <span className={product.stock === 0 ? 'text-red-600' : 'text-green-600'}>
                          {product.stock}
                        </span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-primary-600">${product.precio.toLocaleString()}</p>
                      <button className="btn-primary btn-sm mt-2">
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            ) : productSearch.length >= 2 ? (
              <p className="text-center text-secondary-600 py-8">No se encontraron productos</p>
            ) : (
              <p className="text-center text-secondary-600 py-8">Escribe al menos 2 caracteres para buscar</p>
            )}
          </div>
        </div>

        {/* Right: Cart */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <ShoppingCart className="w-6 h-6 text-primary-600" />
            <h3 className="font-bold text-lg">Carrito ({cart.length})</h3>
          </div>

          <div className="space-y-2 mb-4 max-h-[400px] overflow-y-auto">
            {cart.length === 0 ? (
              <p className="text-center text-secondary-600 py-8">El carrito está vacío</p>
            ) : (
              cart.map(item => (
                <div key={item.product_id} className="p-4 bg-secondary-50 rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <p className="font-medium text-secondary-900">{item.nombre}</p>
                      <p className="text-sm text-secondary-600">{item.marca}</p>
                      <p className="text-sm text-primary-600">${item.precio_unitario.toLocaleString()} c/u</p>
                    </div>
                    <button
                      onClick={() => removeFromCart(item.product_id)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateQuantity(item.product_id, -1)}
                        className="w-8 h-8 rounded-lg bg-white border border-secondary-300 flex items-center justify-center hover:bg-secondary-100"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-12 text-center font-medium">{item.cantidad}</span>
                      <button
                        onClick={() => updateQuantity(item.product_id, 1)}
                        className="w-8 h-8 rounded-lg bg-white border border-secondary-300 flex items-center justify-center hover:bg-secondary-100"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="font-bold text-lg">
                      ${(item.cantidad * item.precio_unitario).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Total */}
          <div className="border-t border-secondary-200 pt-4">
            <div className="flex items-center justify-between mb-4">
              <span className="text-lg font-medium">TOTAL</span>
              <span className="text-3xl font-bold text-primary-600">
                ${calculateTotal().toLocaleString()}
              </span>
            </div>

            <button
              onClick={handleCreateOrder}
              disabled={!selectedClient || cart.length === 0}
              className="btn-primary w-full text-lg py-3"
            >
              Crear Pedido
            </button>
          </div>
        </div>
      </div>

      {/* New Client Modal */}
      {showClientModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowClientModal(false)}>
          <div className="bg-white rounded-lg p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-4">Nuevo Cliente</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Nombre *</label>
                <input
                  type="text"
                  value={newClient.nombre}
                  onChange={(e) => setNewClient({ ...newClient, nombre: e.target.value })}
                  className="input"
                  placeholder="Nombre completo"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">CUIT</label>
                <input
                  type="text"
                  value={newClient.cuit}
                  onChange={(e) => setNewClient({ ...newClient, cuit: e.target.value })}
                  className="input"
                  placeholder="20-12345678-9"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Teléfono</label>
                <input
                  type="text"
                  value={newClient.telefono}
                  onChange={(e) => setNewClient({ ...newClient, telefono: e.target.value })}
                  className="input"
                  placeholder="3541-123456"
                />
              </div>
              <div className="flex gap-2">
                <button onClick={handleCreateClient} className="btn-primary flex-1">Crear</button>
                <button onClick={() => setShowClientModal(false)} className="btn-secondary flex-1">Cancelar</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NewOrder;
