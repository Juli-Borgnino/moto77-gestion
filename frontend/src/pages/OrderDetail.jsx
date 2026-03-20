import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Printer, Check, X } from 'lucide-react';
import { orders as ordersApi } from '../lib/api';
import toast from 'react-hot-toast';

const OrderDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const printRef = useRef();

  useEffect(() => {
    loadOrder();
  }, [id]);

  const loadOrder = async () => {
    try {
      setLoading(true);
      const res = await ordersApi.getById(id);
      setOrder(res.data);
    } catch (error) {
      console.error('Error cargando pedido:', error);
      toast.error('Error cargando pedido');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleUpdateStatus = async (newStatus) => {
    try {
      await ordersApi.updateStatus(id, newStatus);
      toast.success('Estado actualizado');
      loadOrder();
    } catch (error) {
      toast.error('Error actualizando estado');
    }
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

  const getStatusBadge = (estado) => {
    const badges = {
      pendiente: 'badge-warning',
      entregado: 'badge-success',
      cancelado: 'badge-danger'
    };
    return badges[estado] || 'badge-info';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-12 h-12 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="text-center py-12">
        <p className="text-secondary-600">Pedido no encontrado</p>
        <button onClick={() => navigate('/orders')} className="btn-primary mt-4">
          Volver a Pedidos
        </button>
      </div>
    );
  }

  return (
    <div>
      {/* Header - No Print */}
      <div className="no-print space-y-6 mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => navigate('/orders')} className="btn-secondary">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-3xl font-display font-bold text-secondary-900">
                Pedido #{order.numero_pedido}
              </h1>
              <p className="text-secondary-600 mt-1">{formatDate(order.created_at)}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={handlePrint} className="btn-primary flex items-center gap-2">
              <Printer className="w-5 h-5" />
              Imprimir Ticket
            </button>
            {order.estado === 'pendiente' && (
              <>
                <button
                  onClick={() => handleUpdateStatus('entregado')}
                  className="btn bg-green-600 text-white hover:bg-green-700 flex items-center gap-2"
                >
                  <Check className="w-5 h-5" />
                  Entregar
                </button>
                <button
                  onClick={() => handleUpdateStatus('cancelado')}
                  className="btn-danger flex items-center gap-2"
                >
                  <X className="w-5 h-5" />
                  Cancelar
                </button>
              </>
            )}
          </div>
        </div>

        {/* Status */}
        <div className="card">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium text-secondary-700">Estado:</span>
            <span className={`badge text-base ${getStatusBadge(order.estado)}`}>
              {order.estado.toUpperCase()}
            </span>
          </div>
        </div>
      </div>

      {/* Ticket - Printable */}
      <div ref={printRef} className="max-w-2xl mx-auto">
        <div className="card">
          {/* Header del Ticket */}
          <div className="text-center border-b border-secondary-200 pb-6 mb-6">
            <h2 className="text-2xl font-display font-bold text-primary-600">
              MOTO77 DISTRIBUIDOR
            </h2>
            <p className="text-sm text-secondary-600 mt-1">Mayorista Repuestos & Accesorios</p>
            <p className="text-sm text-secondary-600">Despeñaderos, Córdoba</p>
            <p className="text-sm text-secondary-600">Tel: +54 9 3541 68-6710</p>
          </div>

          {/* Info del Pedido */}
          <div className="border-b border-secondary-200 pb-4 mb-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="font-bold text-secondary-900">REMITO Nº {order.numero_pedido}</p>
                <p className="text-secondary-600">Fecha: {formatDate(order.created_at)}</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-secondary-900">Estado: {order.estado}</p>
              </div>
            </div>
          </div>

          {/* Info del Cliente */}
          <div className="bg-secondary-50 rounded-lg p-4 mb-6">
            <p className="font-bold text-secondary-900 mb-2">CLIENTE</p>
            <p className="text-sm text-secondary-900">{order.client_nombre}</p>
            {order.client_cuit && (
              <p className="text-sm text-secondary-600">CUIT: {order.client_cuit}</p>
            )}
            {order.client_telefono && (
              <p className="text-sm text-secondary-600">Tel: {order.client_telefono}</p>
            )}
            {order.client_direccion && (
              <p className="text-sm text-secondary-600">{order.client_direccion}</p>
            )}
          </div>

          {/* Items */}
          <div className="mb-6">
            <table className="w-full text-sm">
              <thead className="border-b-2 border-secondary-300">
                <tr>
                  <th className="text-left py-2">Cant</th>
                  <th className="text-left py-2">Descripción</th>
                  <th className="text-right py-2">Precio</th>
                  <th className="text-right py-2">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-200">
                {order.items.map((item, index) => (
                  <tr key={index}>
                    <td className="py-2 font-medium">{item.cantidad}</td>
                    <td className="py-2">
                      <p className="font-medium">{item.nombre}</p>
                      <p className="text-xs text-secondary-600">
                        Código: {item.codigo} | {item.marca}
                      </p>
                    </td>
                    <td className="py-2 text-right">${item.precio_unitario.toLocaleString()}</td>
                    <td className="py-2 text-right font-medium">${item.subtotal.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Total */}
          <div className="border-t-2 border-secondary-900 pt-4">
            <div className="flex justify-between items-center">
              <span className="text-xl font-bold text-secondary-900">TOTAL</span>
              <span className="text-3xl font-bold text-primary-600">
                ${order.total.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Notas */}
          {order.notas && (
            <div className="mt-6 pt-6 border-t border-secondary-200">
              <p className="text-sm font-medium text-secondary-700 mb-2">Notas:</p>
              <p className="text-sm text-secondary-600">{order.notas}</p>
            </div>
          )}

          {/* Footer del Ticket */}
          <div className="mt-8 pt-6 border-t border-secondary-200 text-center text-sm text-secondary-600">
            <p className="mb-4">Gracias por su compra</p>
            <div className="grid grid-cols-2 gap-8">
              <div>
                <p className="mb-2">_______________________</p>
                <p className="font-medium">Firma del Cliente</p>
              </div>
              <div>
                <p className="mb-2">_______________________</p>
                <p className="font-medium">Aclaración</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderDetail;
