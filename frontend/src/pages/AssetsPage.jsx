import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { Plus, Search, X, Eye, Download } from 'lucide-react';

const statusColors = {
  AVAILABLE: 'bg-green-100 text-green-800',
  ASSIGNED: 'bg-blue-100 text-blue-800',
  IN_REPAIR: 'bg-yellow-100 text-yellow-800',
  RETIRED: 'bg-gray-100 text-gray-800',
  LOST: 'bg-red-100 text-red-800',
  IN_TRANSIT: 'bg-purple-100 text-purple-800',
};

const statusLabels = {
  AVAILABLE: 'Disponible',
  ASSIGNED: 'Asignado',
  IN_REPAIR: 'En reparación',
  RETIRED: 'De baja',
  LOST: 'Extraviado',
  IN_TRANSIT: 'En tránsito',
};

const conditionLabels = {
  NEW: 'Nuevo',
  GOOD: 'Bueno',
  FAIR: 'Regular',
  POOR: 'Malo',
  DAMAGED: 'Dañado',
};

const emptyForm = {
  assetTypeId: '',
  locationId: '',
  internalCode: '',
  serialNumber: '',
  brand: '',
  model: '',
  name: '',
  processor: '',
  ramGb: '',
  storageGb: '',
  storageType: '',
  screenSize: '',
  os: '',
  printType: '',
  purchaseDate: '',
  purchasePrice: '',
  invoiceNumber: '',
  supplier: '',
  warrantyEnd: '',
  status: 'AVAILABLE',
  condition: 'NEW',
  notes: '',
  adComputerName: '',
  ipAddress: '',
  macAddress: '',
};

export default function AssetsPage() {
  const [assets, setAssets] = useState([]);
  const [pagination, setPagination] = useState({});
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const { isOperator } = useAuth();
  const navigate = useNavigate();

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  // Catalogs
  const [assetTypes, setAssetTypes] = useState([]);
  const [locations, setLocations] = useState([]);

  async function loadAssets(page = 1) {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 20 });
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      if (typeFilter) params.set('typeId', typeFilter);
      if (locationFilter) params.set('locationId', locationFilter);
      const { data } = await api.get(`/assets?${params}`);
      setAssets(data.data);
      setPagination(data.pagination);
    } catch (err) {
      console.error('Error loading assets:', err);
    } finally {
      setLoading(false);
    }
  }

  async function loadCatalogs() {
    try {
      const [typesRes, locsRes] = await Promise.all([
        api.get('/catalogs/asset-types'),
        api.get('/catalogs/locations'),
      ]);
      setAssetTypes(typesRes.data);
      setLocations(locsRes.data);
    } catch (err) {
      console.error('Error loading catalogs:', err);
    }
  }

  useEffect(() => {
    loadAssets();
    loadCatalogs();
  }, [statusFilter, typeFilter, locationFilter]);

  function handleSearch(e) {
    e.preventDefault();
    loadAssets(1);
  }

  function handleExportCSV() {
    const headers = ['Codigo', 'Tipo', 'Marca', 'Modelo', 'Nombre', 'Serie', 'Estado', 'Condicion', 'Ubicacion', 'Asignado a'];
    const rows = assets.map((a) => {
      const assignee = a.assignments?.[0]?.employee;
      return [
        a.internalCode || '',
        a.assetType?.name || '',
        a.brand || '',
        a.model || '',
        a.name || '',
        a.serialNumber || '',
        statusLabels[a.status] || a.status,
        conditionLabels[a.condition] || a.condition,
        a.location?.name || '',
        assignee ? `${assignee.firstName} ${assignee.lastName}` : '',
      ];
    });
    const csv = '﻿' + [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `activos_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function openCreate() {
    setEditingAsset(null);
    setForm(emptyForm);
    setShowModal(true);
  }

  function openEdit(asset) {
    setEditingAsset(asset);
    setForm({
      assetTypeId: asset.assetTypeId || '',
      locationId: asset.locationId || '',
      internalCode: asset.internalCode || '',
      serialNumber: asset.serialNumber || '',
      brand: asset.brand || '',
      model: asset.model || '',
      name: asset.name || '',
      processor: asset.processor || '',
      ramGb: asset.ramGb ?? '',
      storageGb: asset.storageGb ?? '',
      storageType: asset.storageType || '',
      screenSize: asset.screenSize || '',
      os: asset.os || '',
      printType: asset.printType || '',
      purchaseDate: asset.purchaseDate ? asset.purchaseDate.substring(0, 10) : '',
      purchasePrice: asset.purchasePrice ?? '',
      invoiceNumber: asset.invoiceNumber || '',
      supplier: asset.supplier || '',
      warrantyEnd: asset.warrantyEnd ? asset.warrantyEnd.substring(0, 10) : '',
      status: asset.status || 'AVAILABLE',
      condition: asset.condition || 'NEW',
      notes: asset.notes || '',
      adComputerName: asset.adComputerName || '',
      ipAddress: asset.ipAddress || '',
      macAddress: asset.macAddress || '',
    });
    setShowModal(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form.assetTypeId || !form.internalCode || !form.brand) {
      toast.error('Completa los campos obligatorios');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        ramGb: form.ramGb ? parseInt(form.ramGb) : null,
        storageGb: form.storageGb ? parseInt(form.storageGb) : null,
        purchasePrice: form.purchasePrice ? parseFloat(form.purchasePrice) : null,
        purchaseDate: form.purchaseDate ? new Date(form.purchaseDate).toISOString() : null,
        warrantyEnd: form.warrantyEnd ? new Date(form.warrantyEnd).toISOString() : null,
        locationId: form.locationId || null,
        serialNumber: form.serialNumber || null,
        notes: form.notes || null,
      };

      if (editingAsset) {
        await api.put(`/assets/${editingAsset.id}`, payload);
        toast.success('Activo actualizado');
      } else {
        await api.post('/assets', payload);
        toast.success('Activo creado');
      }

      setShowModal(false);
      loadAssets();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  }

  // Buscar el tipo seleccionado para mostrar campos dinámicos
  const selectedType = assetTypes.find((t) => t.id === form.assetTypeId);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Inventario de Activos</h2>
          <p className="text-sm text-gray-500">
            {pagination.total ?? 0} activos registrados
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={handleExportCSV} className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors font-medium text-sm">
            <Download className="w-4 h-4" />
            CSV
          </button>
          {isOperator && (
            <button onClick={openCreate} className="btn-primary flex items-center gap-2">
              <Plus className="w-4 h-4" />
              Nuevo Activo
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="flex flex-col sm:flex-row gap-3">
          <form onSubmit={handleSearch} className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por código, serie, marca, modelo..."
              className="input-field pl-10"
            />
          </form>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field sm:w-44"
          >
            <option value="">Todos los estados</option>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="input-field sm:w-44"
          >
            <option value="">Todos los tipos</option>
            {assetTypes.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="input-field sm:w-44"
          >
            <option value="">Todas las ubicaciones</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b bg-gray-50">
              <th className="px-4 py-3 font-medium">Código</th>
              <th className="px-4 py-3 font-medium">Tipo</th>
              <th className="px-4 py-3 font-medium">Equipo</th>
              <th className="px-4 py-3 font-medium">Serie</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              <th className="px-4 py-3 font-medium">Asignado a</th>
              <th className="px-4 py-3 font-medium">Ubicación</th>
              <th className="px-4 py-3 font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-gray-400">
                  Cargando...
                </td>
              </tr>
            ) : assets.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-gray-400">
                  No se encontraron activos
                </td>
              </tr>
            ) : (
              assets.map((asset) => {
                const assignee = asset.assignments?.[0]?.employee;
                return (
                  <tr key={asset.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono text-xs font-medium">{asset.internalCode}</td>
                    <td className="px-4 py-3 text-gray-600">{asset.assetType?.name}</td>
                    <td className="px-4 py-3">
                      <div>
                        <span className="font-medium">{asset.brand} {asset.model}</span>
                        {asset.name && (
                          <span className="block text-xs text-gray-400">{asset.name}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">{asset.serialNumber || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${statusColors[asset.status]}`}>
                        {statusLabels[asset.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {assignee ? `${assignee.firstName} ${assignee.lastName}` : '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-500">{asset.location?.name || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button
                          onClick={() => navigate(`/assets/${asset.id}`)}
                          className="text-primary-600 hover:text-primary-800 p-1"
                          title="Ver detalle"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {isOperator && (
                          <button
                            onClick={() => openEdit(asset)}
                            className="text-gray-500 hover:text-gray-700 p-1 text-xs"
                            title="Editar"
                          >
                            Editar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t">
            <p className="text-sm text-gray-500">
              Página {pagination.page} de {pagination.totalPages}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => loadAssets(pagination.page - 1)}
                disabled={!pagination.hasPrev}
                className="btn-secondary text-sm py-1"
              >
                Anterior
              </button>
              <button
                onClick={() => loadAssets(pagination.page + 1)}
                disabled={!pagination.hasNext}
                className="btn-secondary text-sm py-1"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── MODAL CREAR/EDITAR ─────────────────────────────── */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-10 bg-black/40 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl mx-4 my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h3 className="text-lg font-semibold">
                {editingAsset ? 'Editar Activo' : 'Nuevo Activo'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {/* Fila 1: Tipo + Código */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Tipo de activo *</label>
                  <select
                    value={form.assetTypeId}
                    onChange={(e) => setForm({ ...form, assetTypeId: e.target.value })}
                    className="input-field"
                    required
                  >
                    <option value="">Seleccionar...</option>
                    {assetTypes.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Código interno *</label>
                  <input
                    type="text"
                    value={form.internalCode}
                    onChange={(e) => setForm({ ...form, internalCode: e.target.value })}
                    className="input-field"
                    placeholder="LAP-004"
                    required
                  />
                </div>
              </div>

              {/* Fila 2: Marca + Modelo */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Marca *</label>
                  <input
                    type="text"
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    className="input-field"
                    placeholder="Dell, HP, Lenovo..."
                    required
                  />
                </div>
                <div>
                  <label className="label">Modelo</label>
                  <input
                    type="text"
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    className="input-field"
                    placeholder="Latitude 5540"
                  />
                </div>
              </div>

              {/* Nombre y serie */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Nombre / etiqueta</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="input-field"
                    placeholder="Laptop TI-01"
                  />
                </div>
                <div>
                  <label className="label">Número de serie</label>
                  <input
                    type="text"
                    value={form.serialNumber}
                    onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>

              {/* Campos dinámicos según tipo */}
              {selectedType && (selectedType.trackProcessor || selectedType.trackRam || selectedType.trackStorage) && (
                <div className="grid grid-cols-3 gap-4">
                  {selectedType.trackProcessor && (
                    <div>
                      <label className="label">Procesador</label>
                      <input
                        type="text"
                        value={form.processor}
                        onChange={(e) => setForm({ ...form, processor: e.target.value })}
                        className="input-field"
                        placeholder="Core i7-1365U"
                      />
                    </div>
                  )}
                  {selectedType.trackRam && (
                    <div>
                      <label className="label">RAM (GB)</label>
                      <input
                        type="number"
                        value={form.ramGb}
                        onChange={(e) => setForm({ ...form, ramGb: e.target.value })}
                        className="input-field"
                      />
                    </div>
                  )}
                  {selectedType.trackStorage && (
                    <div>
                      <label className="label">Almacenamiento (GB)</label>
                      <input
                        type="number"
                        value={form.storageGb}
                        onChange={(e) => setForm({ ...form, storageGb: e.target.value })}
                        className="input-field"
                      />
                    </div>
                  )}
                </div>
              )}

              {selectedType?.trackScreen && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Tamaño de pantalla</label>
                    <input
                      type="text"
                      value={form.screenSize}
                      onChange={(e) => setForm({ ...form, screenSize: e.target.value })}
                      className="input-field"
                      placeholder="15.6&quot;"
                    />
                  </div>
                  <div>
                    <label className="label">Sistema operativo</label>
                    <input
                      type="text"
                      value={form.os}
                      onChange={(e) => setForm({ ...form, os: e.target.value })}
                      className="input-field"
                      placeholder="Windows 11 Pro"
                    />
                  </div>
                </div>
              )}

              {selectedType?.trackPrintType && (
                <div>
                  <label className="label">Tipo de impresión</label>
                  <input
                    type="text"
                    value={form.printType}
                    onChange={(e) => setForm({ ...form, printType: e.target.value })}
                    className="input-field"
                    placeholder="Láser monocromática"
                  />
                </div>
              )}

              {/* Ubicación + Estado */}
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="label">Ubicación</label>
                  <select
                    value={form.locationId}
                    onChange={(e) => setForm({ ...form, locationId: e.target.value })}
                    className="input-field"
                  >
                    <option value="">Sin ubicación</option>
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>{l.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Estado</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="input-field"
                  >
                    {Object.entries(statusLabels).map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Condición</label>
                  <select
                    value={form.condition}
                    onChange={(e) => setForm({ ...form, condition: e.target.value })}
                    className="input-field"
                  >
                    {Object.entries(conditionLabels).map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Compra */}
              <div className="border-t pt-4">
                <p className="text-sm font-medium text-gray-600 mb-3">Información de compra</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Fecha de compra</label>
                    <input
                      type="date"
                      value={form.purchaseDate}
                      onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label">Precio (GTQ)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={form.purchasePrice}
                      onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label">No. Factura</label>
                    <input
                      type="text"
                      value={form.invoiceNumber}
                      onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label">Proveedor</label>
                    <input
                      type="text"
                      value={form.supplier}
                      onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label">Fin garantía</label>
                    <input
                      type="date"
                      value={form.warrantyEnd}
                      onChange={(e) => setForm({ ...form, warrantyEnd: e.target.value })}
                      className="input-field"
                    />
                  </div>
                </div>
              </div>

              {/* Red / AD */}
              <div className="border-t pt-4">
                <p className="text-sm font-medium text-gray-600 mb-3">Red / Active Directory</p>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="label">Nombre AD</label>
                    <input
                      type="text"
                      value={form.adComputerName}
                      onChange={(e) => setForm({ ...form, adComputerName: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label">IP</label>
                    <input
                      type="text"
                      value={form.ipAddress}
                      onChange={(e) => setForm({ ...form, ipAddress: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label">MAC</label>
                    <input
                      type="text"
                      value={form.macAddress}
                      onChange={(e) => setForm({ ...form, macAddress: e.target.value })}
                      className="input-field"
                    />
                  </div>
                </div>
              </div>

              {/* Notas */}
              <div>
                <label className="label">Notas</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="input-field"
                  rows={2}
                />
              </div>
            </form>

            <div className="flex justify-end gap-3 px-6 py-4 border-t bg-gray-50 rounded-b-xl">
              <button onClick={() => setShowModal(false)} className="btn-secondary">
                Cancelar
              </button>
              <button onClick={handleSave} disabled={saving} className="btn-primary">
                {saving ? 'Guardando...' : editingAsset ? 'Actualizar' : 'Crear Activo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
