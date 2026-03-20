import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, Users, ShoppingCart, AlertTriangle, TrendingUp } from 'lucide-react';
import { products, clients, orders } from '../lib/api';
import toast from 'react-hot-toast';

const Dashboard = () => {
  const [stats, setStats] = useState({
    products: { total: 0, stockCero: 0, stockBajo: 0 },
    clients: { total: 0 },
    orders: { total: 0, pendientes: 0, totalVentas: 0 }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const [productsRes, ordersRes] = await Promise.all([
        products.getStats(),
        orders.getStats()
      ]);

      // Obtener total de clientes
      const clientsRes = await clients.getAll({ limit: 1 });

      setStats({
        products: productsRes.data,
        clients: { total: clientsRes.data.pagination.total },
        orders: ordersRes.data
      });
    } catch (error) {
      console.error('Error cargando estadísticas:', error);
      toast.error('Error cargando estadísticas');
    } finally {
      setLoading(false);
    }
  };

  const StatCard = ({ title, value, icon: Icon, color, link }) => (
    <Link to={link} className="card hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-secondary-600 text-sm font-medium">{title}</p>
          <p className="text-3xl font-bold text-secondary-900 mt-2">{value}</p>
        </div>
        <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${color}`}>
          <Icon className="w-7 h-7 text-white" />
        </div>
      </div>
    </Link>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-12 h-12 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-display font-bold text-secondary-900">Dashboard</h1>
        <p className="text-secondary-600 mt-1">Resumen general del sistema</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Productos"
          value={stats.products.total.toLocaleString()}
          icon={Package}
          color="bg-blue-500"
          link="/products"
        />
        
        <StatCard
          title="Total Clientes"
          value={stats.clients.total.toLocaleString()}
          icon={Users}
          color="bg-green-500"
          link="/clients"
        />
        
        <StatCard
          title="Pedidos Pendientes"
          value={stats.orders.pendientes}
          icon={ShoppingCart}
          color="bg-yellow-500"
          link="/orders?estado=pendiente"
        />
        
        <StatCard
          title="Total Ventas"
          value={`$${stats.orders.totalVentas.toLocaleString()}`}
          icon={TrendingUp}
          color="bg-primary-600"
          link="/orders"
        />
      </div>

      {/* Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Stock Alerts */}
        <div className="card">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <h3 className="font-bold text-secondary-900">Alertas de Stock</h3>
              <p className="text-sm text-secondary-600">Productos que requieren atención</p>
            </div>
          </div>

          <div className="space-y-3">
            <Link 
              to="/products?stockCero=true"
              className="flex items-center justify-between p-4 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
            >
              <div>
                <p className="font-medium text-red-900">Stock en cero</p>
                <p className="text-sm text-red-700">Productos sin disponibilidad</p>
              </div>
              <span className="text-2xl font-bold text-red-600">
                {stats.products.stockCero}
              </span>
            </Link>

            <Link 
              to="/products?stockBajo=true"
              className="flex items-center justify-between p-4 bg-yellow-50 rounded-lg hover:bg-yellow-100 transition-colors"
            >
              <div>
                <p className="font-medium text-yellow-900">Stock bajo</p>
                <p className="text-sm text-yellow-700">Menos de 5 unidades</p>
              </div>
              <span className="text-2xl font-bold text-yellow-600">
                {stats.products.stockBajo}
              </span>
            </Link>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="card">
          <h3 className="font-bold text-secondary-900 mb-4">Acciones Rápidas</h3>
          
          <div className="space-y-3">
            <Link
              to="/orders/new"
              className="flex items-center gap-3 p-4 bg-primary-50 rounded-lg hover:bg-primary-100 transition-colors group"
            >
              <div className="w-10 h-10 rounded-lg bg-primary-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                <ShoppingCart className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="font-medium text-primary-900">Nuevo Pedido</p>
                <p className="text-sm text-primary-700">Crear un pedido de venta</p>
              </div>
            </Link>

            <Link
              to="/clients"
              className="flex items-center gap-3 p-4 bg-secondary-100 rounded-lg hover:bg-secondary-200 transition-colors group"
            >
              <div className="w-10 h-10 rounded-lg bg-secondary-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Users className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="font-medium text-secondary-900">Ver Clientes</p>
                <p className="text-sm text-secondary-700">Gestionar base de clientes</p>
              </div>
            </Link>

            <Link
              to="/products"
              className="flex items-center gap-3 p-4 bg-secondary-100 rounded-lg hover:bg-secondary-200 transition-colors group"
            >
              <div className="w-10 h-10 rounded-lg bg-secondary-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Package className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="font-medium text-secondary-900">Ver Productos</p>
                <p className="text-sm text-secondary-700">Gestionar inventario</p>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
