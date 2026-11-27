import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { Monitor, Users, CheckCircle, Package, AlertTriangle, ArrowRight, Clock } from 'lucide-react';

const statusLabels = {
  AVAILABLE: 'Disponible',
  ASSIGNED: 'Asignado',
  IN_REPAIR: 'En reparacion',
  RETIRED: 'De baja',
  LOST: 'Extraviado',
  IN_TRANSIT: 'En transito',
};

const statusColors = {
  AVAILABLE: '#22c55e',
  ASSIGNED: '#3b82f6',
  IN_REPAIR: '#eab308',
  RETIRED: '#6b7280',
  LOST: '#ef4444',
  IN_TRANSIT: '#a855f7',
};

const statusBg = {
  AVAILABLE: 'bg-green-100 text-green-800',
  ASSIGNED: 'bg-blue-100 text-blue-800',
  IN_REPAIR: 'bg-yellow-100 text-yellow-800',
  RETIRED: 'bg-gray-100 text-gray-800',
  LOST: 'bg-red-100 text-red-800',
  IN_TRANSIT: 'bg-purple-100 text-purple-800',
};

function fmt(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('es-GT', { year: 'numeric', month: 'short', day: 'numeric' });
}

function fmtTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('es-GT', { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit' });
}

// Simple horizontal bar component
function HBar({ label, value, max, color = '#3b82f6', suffix = '' }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-28 text-right text-gray-600 truncate" title={label}>{label}</span>
      <div className="flex-1 bg-gray-100 rounded-full h-6 relative overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700 ease-out"
          style={{ width: `${Math.max(pct, 2)}%`, backgroundColor: color }}
        />
        <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-gray-700">
          {value}{suffix}
        </span>
      </div>
    </div>
  );
}

// Donut chart for assigned vs available
function DonutChart({ assigned, available, total }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const assignedPct = total > 0 ? assigned / total : 0;
  const availablePct = total > 0 ? available / total : 0;
  const otherPct = 1 - assignedPct - availablePct;

  const assignedLen = circumference * assignedPct;
  const availableLen = circumference * availablePct;
  const otherLen = circumference * otherPct;

  const assignedOffset = 0;
  const availableOffset = -(assignedLen);
  const otherOffset = -(assignedLen + availableLen);

  return (
    <div className="flex items-center gap-6">
      <div className="relative">
        <svg width="140" height="140" viewBox="0 0 140 140">
          <circle cx="70" cy="70" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="14" />
          {total > 0 && (
            <>
              <circle cx="70" cy="70" r={radius} fill="none" stroke="#3b82f6" strokeWidth="14"
                strokeDasharray={`${assignedLen} ${circumference - assignedLen}`}
                strokeDashoffset={assignedOffset}
                transform="rotate(-90 70 70)"
                className="transition-all duration-700"
              />
              <circle cx="70" cy="70" r={radius} fill="none" stroke="#22c55e" strokeWidth="14"
                strokeDasharray={`${availableLen} ${circumference - availableLen}`}
                strokeDashoffset={availableOffset}
                transform="rotate(-90 70 70)"
                className="transition-all duration-700"
              />
              {otherPct > 0 && (
                <circle cx="70" cy="70" r={radius} fill="none" stroke="#d1d5db" strokeWidth="14"
                  strokeDasharray={`${otherLen} ${circumference - otherLen}`}
                  strokeDashoffset={otherOffset}
                  transform="rotate(-90 70 70)"
                  className="transition-all duration-700"
                />
              )}
            </>
          )}
          <text x="70" y="66" textAnchor="middle" className="text-2xl font-bold fill-gray-800" fontSize="22">{total}</text>
          <text x="70" y="84" textAnchor="middle" className="text-xs fill-gray-500" fontSize="11">activos</text>
        </svg>
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-blue-500" />
          <span className="text-gray-600">Asignados: <strong>{assigned}</strong></span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-green-500" />
          <span className="text-gray-600">Disponibles: <strong>{available}</strong></span>
        </div>
        {(total - assigned - available) > 0 && (
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-gray-300" />
            <span className="text-gray-600">Otros: <strong>{total - assigned - available}</strong></span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const { data } = await api.get('/dashboard/stats');
        setStats(data);
      } catch (err) {
        console.error('Error loading dashboard:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
      </div>
    );
  }

  if (!stats) {
    return <p className="text-center text-gray-500 py-16">Error al cargar el dashboard.</p>;
  }

  const { summary, assetsByStatus, assetsByType, assetsByLocation, recentMovements, warrantyExpiring } = stats;
  const maxByType = Math.max(...(assetsByType || []).map((t) => t.count || 0), 1);
  const maxByLocation = Math.max(...(assetsByLocation || []).map((l) => l.count || 0), 1);

  const typeBarColors = ['#6366f1', '#8b5cf6', '#ec4899', '#f97316', '#14b8a6', '#06b6d4', '#84cc16', '#f43f5e'];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card flex items-center gap-4">
          <div className="p-3 rounded-xl bg-indigo-50">
            <Monitor className="w-6 h-6 text-indigo-600" />
          </div>
          <div>
            <p className="text-2xl font-bold">{summary.totalAssets}</p>
            <p className="text-xs text-gray-500">Total Activos</p>
          </div>
        </div>

        <div className="card flex items-center gap-4">
          <div className="p-3 rounded-xl bg-emerald-50">
            <Users className="w-6 h-6 text-emerald-600" />
          </div>
          <div>
            <p className="text-2xl font-bold">{summary.totalEmployees}</p>
            <p className="text-xs text-gray-500">Colaboradores</p>
          </div>
        </div>

        <div className="card flex items-center gap-4">
          <div className="p-3 rounded-xl bg-blue-50">
            <CheckCircle className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <p className="text-2xl font-bold">{summary.activeAssignments}</p>
            <p className="text-xs text-gray-500">Asignados</p>
          </div>
        </div>

        <div className="card flex items-center gap-4">
          <div className="p-3 rounded-xl bg-green-50">
            <Package className="w-6 h-6 text-green-600" />
          </div>
          <div>
            <p className="text-2xl font-bold">{summary.availableAssets}</p>
            <p className="text-xs text-gray-500">Disponibles</p>
          </div>
        </div>
      </div>

      {/* Row 2: Donut + Status breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Donut */}
        <div className="card">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Distribucion de Activos</h3>
          <div className="flex justify-center">
            <DonutChart
              assigned={summary.activeAssignments}
              available={summary.availableAssets}
              total={summary.totalAssets}
            />
          </div>
        </div>

        {/* Status breakdown */}
        <div className="card">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Activos por Estado</h3>
          <div className="space-y-2">
            {(assetsByStatus || []).map((s) => (
              <div key={s.status} className="flex items-center justify-between py-1.5 px-3 rounded-lg hover:bg-gray-50">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: statusColors[s.status] || '#6b7280' }} />
                  <span className="text-sm text-gray-700">{statusLabels[s.status] || s.status}</span>
                </div>
                <span className="text-sm font-semibold text-gray-800">{s.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Bar charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* By Type */}
        <div className="card">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Activos por Tipo</h3>
          <div className="space-y-3">
            {(assetsByType || []).map((t, idx) => (
              <HBar
                key={t.assetTypeId}
                label={t.type || `Tipo ${t.assetTypeId}`}
                value={t.count}
                max={maxByType}
                color={typeBarColors[idx % typeBarColors.length]}
              />
            ))}
            {(!assetsByType || assetsByType.length === 0) && (
              <p className="text-sm text-gray-400">Sin datos</p>
            )}
          </div>
        </div>

        {/* By Location */}
        <div className="card">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Activos por Ubicacion</h3>
          <div className="space-y-3">
            {(assetsByLocation || []).map((l, idx) => (
              <HBar
                key={l.locationId || idx}
                label={l.location || 'Sin ubicacion'}
                value={l.count}
                max={maxByLocation}
                color="#0ea5e9"
              />
            ))}
            {(!assetsByLocation || assetsByLocation.length === 0) && (
              <p className="text-sm text-gray-400">Sin datos</p>
            )}
          </div>
        </div>
      </div>

      {/* Row 4: Warranty expiring + Recent movements */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Warranty */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Garantias por Vencer (90 dias)
            </h3>
            <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-medium">
              {summary.warrantyExpiringCount}
            </span>
          </div>
          {(!warrantyExpiring || warrantyExpiring.length === 0) ? (
            <p className="text-sm text-gray-400">No hay garantias proximas a vencer</p>
          ) : (
            <div className="overflow-x-auto -mx-6 px-6">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-gray-500 border-b">
                    <th className="pb-2 font-medium">Codigo</th>
                    <th className="pb-2 font-medium">Equipo</th>
                    <th className="pb-2 font-medium">Vence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {warrantyExpiring.map((w) => (
                    <tr key={w.id} className="hover:bg-gray-50">
                      <td className="py-2">
                        <Link to={`/assets/${w.id}`} className="font-mono text-xs text-primary-600 hover:underline">
                          {w.internalCode}
                        </Link>
                      </td>
                      <td className="py-2 text-gray-700">{w.brand} {w.model}</td>
                      <td className="py-2 text-amber-600 font-medium">{fmt(w.warrantyEnd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent Movements */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <Clock className="w-4 h-4 text-gray-400" />
              Movimientos Recientes
            </h3>
          </div>
          {(!recentMovements || recentMovements.length === 0) ? (
            <p className="text-sm text-gray-400">Sin movimientos recientes</p>
          ) : (
            <div className="space-y-3">
              {recentMovements.map((m) => (
                <div key={m.id} className="flex gap-3">
                  <div className="mt-1.5">
                    <div className="w-2 h-2 rounded-full bg-primary-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-700 truncate">
                      <span className="font-medium">{m.action}</span>
                      {m.entityType && <span className="text-gray-400"> · {m.entityType}</span>}
                    </p>
                    {m.details && (
                      <p className="text-xs text-gray-400 truncate">{m.details}</p>
                    )}
                    <p className="text-xs text-gray-400 mt-0.5">{fmtTime(m.createdAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick links */}
      <div className="flex gap-4">
        <Link to="/assets" className="flex items-center gap-2 text-sm text-primary-600 hover:text-primary-700 font-medium">
          Ver Inventario <ArrowRight className="w-4 h-4" />
        </Link>
        <Link to="/employees" className="flex items-center gap-2 text-sm text-primary-600 hover:text-primary-700 font-medium">
          Ver Colaboradores <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
