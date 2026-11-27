import { useEffect, useState } from 'react';
import api from '../lib/api';
import { Search, Download, Clock, Filter, X, ChevronLeft, ChevronRight } from 'lucide-react';

const actionLabels = {
  CREATE: 'Creacion',
  UPDATE: 'Actualizacion',
  DELETE: 'Eliminacion',
  ASSIGN: 'Asignacion',
  UNASSIGN: 'Devolucion',
  STATUS_CHANGE: 'Cambio de estado',
  IMPORT: 'Importacion',
  EXPORT: 'Exportacion',
  LOGIN: 'Inicio de sesion',
  AD_SYNC: 'Sincronizacion AD',
};

const actionColors = {
  CREATE: 'bg-green-100 text-green-700',
  UPDATE: 'bg-blue-100 text-blue-700',
  DELETE: 'bg-red-100 text-red-700',
  ASSIGN: 'bg-indigo-100 text-indigo-700',
  UNASSIGN: 'bg-amber-100 text-amber-700',
  STATUS_CHANGE: 'bg-purple-100 text-purple-700',
  LOGIN: 'bg-gray-100 text-gray-700',
};

const entityLabels = {
  Asset: 'Activo',
  Employee: 'Colaborador',
  Assignment: 'Asignacion',
  User: 'Usuario',
  Department: 'Departamento',
  Location: 'Ubicacion',
  AssetType: 'Tipo de Activo',
};

function fmtDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('es-GT', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

function fmtTime(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleTimeString('es-GT', {
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

export default function AuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({});
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [entityTypeFilter, setEntityTypeFilter] = useState('');
  const [userFilter, setUserFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Filter options from backend
  const [filterOptions, setFilterOptions] = useState({ actions: [], entityTypes: [], users: [] });

  async function loadFilters() {
    try {
      const { data } = await api.get('/audit/filters');
      setFilterOptions(data);
    } catch (err) {
      console.error('Error loading filter options:', err);
    }
  }

  async function loadLogs(page = 1) {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 30 });
      if (search) params.set('search', search);
      if (actionFilter) params.set('action', actionFilter);
      if (entityTypeFilter) params.set('entityType', entityTypeFilter);
      if (userFilter) params.set('userId', userFilter);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      const { data } = await api.get(`/audit?${params}`);
      setLogs(data.data);
      setPagination(data.pagination);
    } catch (err) {
      console.error('Error loading audit logs:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLogs();
    loadFilters();
  }, [actionFilter, entityTypeFilter, userFilter]);

  function handleSearch(e) {
    e.preventDefault();
    loadLogs(1);
  }

  function handleDateFilter() {
    loadLogs(1);
  }

  function clearFilters() {
    setSearch('');
    setActionFilter('');
    setEntityTypeFilter('');
    setUserFilter('');
    setDateFrom('');
    setDateTo('');
    setTimeout(() => loadLogs(1), 0);
  }

  async function handleExport() {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (actionFilter) params.set('action', actionFilter);
      if (entityTypeFilter) params.set('entityType', entityTypeFilter);
      if (userFilter) params.set('userId', userFilter);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);

      const response = await api.get(`/audit/export?${params}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `bitacora_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error exporting:', err);
    }
  }

  const hasActiveFilters = actionFilter || entityTypeFilter || userFilter || dateFrom || dateTo;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Bitacora de Auditoria</h2>
          <p className="text-sm text-gray-500">
            {pagination.total ?? 0} registros
          </p>
        </div>
        <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors font-medium text-sm">
          <Download className="w-4 h-4" />
          Exportar CSV
        </button>
      </div>

      {/* Filters */}
      <div className="card space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <form onSubmit={handleSearch} className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar en descripcion o ID..."
              className="input-field pl-10"
            />
          </form>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="input-field sm:w-44"
          >
            <option value="">Todas las acciones</option>
            {filterOptions.actions.map((a) => (
              <option key={a} value={a}>{actionLabels[a] || a}</option>
            ))}
          </select>

          <select
            value={entityTypeFilter}
            onChange={(e) => setEntityTypeFilter(e.target.value)}
            className="input-field sm:w-44"
          >
            <option value="">Todos los tipos</option>
            {filterOptions.entityTypes.map((t) => (
              <option key={t} value={t}>{entityLabels[t] || t}</option>
            ))}
          </select>

          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-1 px-3 py-2 border rounded-lg text-sm font-medium transition-colors ${
              hasActiveFilters ? 'border-primary-300 bg-primary-50 text-primary-700' : 'border-gray-300 text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Filter className="w-4 h-4" />
            Filtros
          </button>
        </div>

        {/* Expanded filters */}
        {showFilters && (
          <div className="flex flex-col sm:flex-row gap-3 pt-3 border-t border-gray-100">
            <select
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              className="input-field sm:w-48"
            >
              <option value="">Todos los usuarios</option>
              {filterOptions.users.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-500 whitespace-nowrap">Desde:</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-500 whitespace-nowrap">Hasta:</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="input-field"
              />
            </div>
            <button onClick={handleDateFilter} className="btn-primary text-sm py-2">
              Aplicar
            </button>
            {hasActiveFilters && (
              <button onClick={clearFilters} className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700">
                <X className="w-3 h-3" /> Limpiar
              </button>
            )}
          </div>
        )}
      </div>

      {/* Log table */}
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b bg-gray-50">
              <th className="px-4 py-3 font-medium">Fecha / Hora</th>
              <th className="px-4 py-3 font-medium">Accion</th>
              <th className="px-4 py-3 font-medium">Tipo</th>
              <th className="px-4 py-3 font-medium">Descripcion</th>
              <th className="px-4 py-3 font-medium">Usuario</th>
              <th className="px-4 py-3 font-medium">IP</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  Cargando...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  No se encontraron registros
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-1.5 text-gray-600">
                      <Clock className="w-3.5 h-3.5 text-gray-400" />
                      <div>
                        <span className="text-xs">{fmtDate(log.createdAt)}</span>
                        <span className="text-xs text-gray-400 ml-1">{fmtTime(log.createdAt)}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full ${actionColors[log.action] || 'bg-gray-100 text-gray-700'}`}>
                      {actionLabels[log.action] || log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600 text-xs">
                    {entityLabels[log.entityType] || log.entityType}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-gray-700 text-sm max-w-md truncate" title={log.description || ''}>
                      {log.description || '—'}
                    </p>
                    {log.entityId && (
                      <span className="text-xs text-gray-400 font-mono">{log.entityId.substring(0, 12)}...</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-600 text-sm">
                    {log.user?.name || 'Sistema'}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-400 font-mono">
                    {log.ipAddress || '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t">
            <p className="text-sm text-gray-500">
              Pagina {pagination.page} de {pagination.totalPages} ({pagination.total} registros)
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => loadLogs(pagination.page - 1)}
                disabled={!pagination.hasPrev}
                className="btn-secondary text-sm py-1 flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" /> Anterior
              </button>
              <button
                onClick={() => loadLogs(pagination.page + 1)}
                disabled={!pagination.hasNext}
                className="btn-secondary text-sm py-1 flex items-center gap-1"
              >
                Siguiente <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
