import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, Eye, Check, X } from 'lucide-react';
import { orders as ordersApi } from '../lib/api';
import toast from 'react-hot-toast';

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterEstado, setFilterEstado] = useState('');
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 30,
    total: 0,
    totalPages: 0
  });

  useEffect(() => {
    loadOrders();
  }, [pagination.page, search, filterEstado]);

  const loadOrders = async () => {
    try {
      setLoading(true);
      const params = {
        page: pagination.page,
        limit: pagination.limit,
        search,
        estado: filterEstado
      };
      
      const res = await ordersApi.getAll(params);
      setOrders(res.data.orders);
      setPagination(res.data.pagination);
    } catch (error) {
      console.error('Error cargando pedidos:', error);
      toast.error('Error cargando pedidos');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (id, newStatus) => {
    try {
      await ordersApi.updateStatus(id, newStatus);
      toast.success('Estado actualizado');
      loadOrders();
    } catch (error) {
      toast.error('Error actualizando estado');
    }
  };

  const getStatusBadge = (estado) => {
    const badges = {
      pendiente: 'badge-warning',
      entregado: 'badge-success',
      cancelado: 'badge-danger'
    };
    return badges[estado] || 'badge-info';
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold text-secondary-900">Pedidos</h1>
          <p className="text-secondary-600 mt-1">{pagination.total} pedidos totales</p>
        </div>
        <Link to="/orders/new" className="btn-primary flex items-center gap-2">
          <Plus className="w-5 h-5" />
          Nuevo Pedido
        </Link>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary-400" />
            <input
              type="text"
              placeholder="Buscar por número de pedido o cliente..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-10"
            />
          </div>

          {/* Status filter */}
          <div className="flex gap-2">
            <button
              onClick={() => setFilterEstado('')}
              className={`btn ${filterEstado === '' ? 'btn-primary' : 'btn-secondary'}`}
            >
              Todos
            </button>
            <button
              onClick={() => setFilterEstado('pendiente')}
              className={`btn ${filterEstado === 'pendiente' ? 'bg-yellow-500 text-white' : 'btn-secondary'}`}
            >
              Pendientes
            </button>
            <button
              onClick={() => setFilterEstado('entregado')}
              className={`btn ${filterEstado === 'entregado' ? 'bg-green-500 text-white' : 'btn-secondary'}`}
            >
              Entregados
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
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-700 uppercase">Nº Pedido</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-700 uppercase">Cliente</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-700 uppercase">Fecha</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-700 uppercase">Items</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-700 uppercase">Total</th>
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
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-12 text-center text-secondary-600">
                    No se encontraron pedidos
                  </td>
                </tr>
              ) : (
                orders.map(order => (
                  <tr key={order.id} className="hover:bg-secondary-50">
                    <td className="px-6 py-4 text-sm font-medium text-secondary-900">
                      #{order.numero_pedido}
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-secondary-900">{order.client_nombre}</div>
                      {order.client_telefono && (
                        <div className="text-sm text-secondary-500">{order.client_telefono}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-secondary-600">
                      {formatDate(order.created_at)}
                    </td>
                    <td className="px-6 py-4 text-sm text-secondary-600">
                      {order.items_count} productos
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-secondary-900">
                      ${order.total.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <span className={`badge ${getStatusBadge(order.estado)}`}>
                        {order.estado}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/orders/${order.id}`}
                          className="text-primary-600 hover:text-primary-700"
                          title="Ver detalle"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        {order.estado === 'pendiente' && (
                          <>
                            <button
                              onClick={() => handleUpdateStatus(order.id, 'entregado')}
                              className="text-green-600 hover:text-green-700"
                              title="Marcar como entregado"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleUpdateStatus(order.id, 'cancelado')}
                              className="text-red-600 hover:text-red-700"
                              title="Cancelar"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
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
    </div>
  );
};

export default Orders;
