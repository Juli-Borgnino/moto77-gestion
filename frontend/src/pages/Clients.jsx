import { useState, useEffect } from 'react';
import { Search, UserPlus, Edit2, Trash2, Eye } from 'lucide-react';
import { clients as clientsApi } from '../lib/api';
import toast from 'react-hot-toast';

const Clients = () => {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 30,
    total: 0,
    totalPages: 0
  });
  const [editingClient, setEditingClient] = useState(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    loadClients();
  }, [pagination.page, search]);

  const loadClients = async () => {
    try {
      setLoading(true);
      const params = {
        page: pagination.page,
        limit: pagination.limit,
        search
      };
      
      const res = await clientsApi.getAll(params);
      setClients(res.data.clients);
      setPagination(res.data.pagination);
    } catch (error) {
      console.error('Error cargando clientes:', error);
      toast.error('Error cargando clientes');
    } finally {
      setLoading(false);
    }
  };

  const handleNew = () => {
    setEditingClient({
      nombre: '',
      cuit: '',
      telefono: '',
      email: '',
      direccion: '',
      notas: ''
    });
    setShowModal(true);
  };

  const handleEdit = (client) => {
    setEditingClient({ ...client });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!editingClient.nombre.trim()) {
      toast.error('El nombre es requerido');
      return;
    }

    try {
      if (editingClient.id) {
        await clientsApi.update(editingClient.id, editingClient);
        toast.success('Cliente actualizado');
      } else {
        await clientsApi.create(editingClient);
        toast.success('Cliente creado');
      }
      setShowModal(false);
      setEditingClient(null);
      loadClients();
    } catch (error) {
      toast.error('Error guardando cliente');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar este cliente?')) return;
    
    try {
      await clientsApi.delete(id);
      toast.success('Cliente eliminado');
      loadClients();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Error eliminando cliente');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold text-secondary-900">Clientes</h1>
          <p className="text-secondary-600 mt-1">{pagination.total} clientes registrados</p>
        </div>
        <button
          onClick={handleNew}
          className="btn-primary flex items-center gap-2"
        >
          <UserPlus className="w-5 h-5" />
          Nuevo Cliente
        </button>
      </div>

      {/* Search */}
      <div className="card">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary-400" />
          <input
            type="text"
            placeholder="Buscar por nombre, CUIT o teléfono..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10"
          />
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-secondary-50 border-b border-secondary-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-700 uppercase">Nombre</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-700 uppercase">CUIT</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-700 uppercase">Teléfono</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-700 uppercase">Pedidos</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-secondary-700 uppercase">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-secondary-200">
              {loading ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center">
                    <div className="flex justify-center">
                      <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
                    </div>
                  </td>
                </tr>
              ) : clients.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-secondary-600">
                    No se encontraron clientes
                  </td>
                </tr>
              ) : (
                clients.map(client => (
                  <tr key={client.id} className="hover:bg-secondary-50">
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-secondary-900">{client.nombre}</div>
                      {client.email && (
                        <div className="text-sm text-secondary-500">{client.email}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-secondary-600">{client.cuit || '-'}</td>
                    <td className="px-6 py-4 text-sm text-secondary-600">{client.telefono || '-'}</td>
                    <td className="px-6 py-4 text-sm">
                      <span className="badge badge-info">{client.total_pedidos || 0} pedidos</span>
                    </td>
                    <td className="px-6 py-4 text-sm text-right space-x-2">
                      <button
                        onClick={() => handleEdit(client)}
                        className="text-primary-600 hover:text-primary-700"
                        title="Editar"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(client.id)}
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

      {/* Edit/Create Modal */}
      {showModal && editingClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-4">
              {editingClient.id ? 'Editar Cliente' : 'Nuevo Cliente'}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Nombre *</label>
                <input
                  type="text"
                  value={editingClient.nombre}
                  onChange={(e) => setEditingClient({ ...editingClient, nombre: e.target.value })}
                  className="input"
                  placeholder="Nombre completo o razón social"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">CUIT</label>
                <input
                  type="text"
                  value={editingClient.cuit}
                  onChange={(e) => setEditingClient({ ...editingClient, cuit: e.target.value })}
                  className="input"
                  placeholder="20-12345678-9"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Teléfono</label>
                <input
                  type="text"
                  value={editingClient.telefono}
                  onChange={(e) => setEditingClient({ ...editingClient, telefono: e.target.value })}
                  className="input"
                  placeholder="3541-123456"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Email</label>
                <input
                  type="email"
                  value={editingClient.email}
                  onChange={(e) => setEditingClient({ ...editingClient, email: e.target.value })}
                  className="input"
                  placeholder="cliente@email.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Dirección</label>
                <input
                  type="text"
                  value={editingClient.direccion}
                  onChange={(e) => setEditingClient({ ...editingClient, direccion: e.target.value })}
                  className="input"
                  placeholder="Calle 123, Ciudad"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Notas</label>
                <textarea
                  value={editingClient.notas}
                  onChange={(e) => setEditingClient({ ...editingClient, notas: e.target.value })}
                  className="input"
                  rows="3"
                  placeholder="Notas adicionales..."
                />
              </div>
              <div className="flex gap-2">
                <button onClick={handleSave} className="btn-primary flex-1">
                  {editingClient.id ? 'Actualizar' : 'Crear'}
                </button>
                <button onClick={() => setShowModal(false)} className="btn-secondary flex-1">
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Clients;
