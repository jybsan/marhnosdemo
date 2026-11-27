import { useEffect, useState } from 'react';
import { ArrowLeftRight, Plus, RotateCcw, Search, Package, User } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../lib/api';

export default function AssignmentsPage() {
  const [assignments, setAssignments] = useState([]);
  const [assets, setAssets] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('active');
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState(null);

  // Form state para asignar
  const [assignForm, setAssignForm] = useState({ assetId: '', employeeId: '', notes: '' });
  // Form state para devolver
  const [returnForm, setReturnForm] = useState({ notes: '', conditionOnReturn: '' });

  useEffect(() => {
    loadAssignments();
  }, [filter, search]);

  async function loadAssignments() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filter) params.append('status', filter);
      if (search) params.append('search', search);
      const { data } = await api.get(`/assignments?${params}`);
      setAssignments(data);
    } catch (err) {
      toast.error('Error al cargar asignaciones');
    } finally {
      setLoading(false);
    }
  }

  async function loadFormData() {
    try {
      const [assetsRes, employeesRes] = await Promise.all([
        api.get('/assets?status=AVAILABLE&limit=100'),
        api.get('/employees?limit=100'),
      ]);
      setAssets(assetsRes.data.data || []);
      setEmployees(employeesRes.data.data || []);
    } catch (err) {
      toast.error('Error al cargar datos');
    }
  }

  async function handleAssign(e) {
    e.preventDefault();
    try {
      await api.post('/assignments/assign', assignForm);
      toast.success('Activo asignado exitosamente');
      setShowAssignModal(false);
      setAssignForm({ assetId: '', employeeId: '', notes: '' });
      loadAssignments();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al asignar');
    }
  }

  async function handleReturn(e) {
    e.preventDefault();
    try {
      await api.post('/assignments/return', {
        assignmentId: selectedAssignment.id,
        notes: returnForm.notes,
        conditionOnReturn: returnForm.conditionOnReturn,
      });
      toast.success('Activo devuelto exitosamente');
      setShowReturnModal(false);
      setSelectedAssignment(null);
      setReturnForm({ notes: '', conditionOnReturn: '' });
      loadAssignments();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al devolver');
    }
  }

  function openAssignModal() {
    loadFormData();
    setShowAssignModal(true);
  }

  function openReturnModal(assignment) {
    setSelectedAssignment(assignment);
    setReturnForm({ notes: '', conditionOnReturn: '' });
    setShowReturnModal(true);
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('es-GT', {
      year: 'numeric', month: 'short', day: 'numeric',
    });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Asignaciones</h2>
          <p className="text-gray-500 text-sm mt-1">Control de asignación y devolución de activos</p>
        </div>
        <button onClick={openAssignModal} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Asignar Activo
        </button>
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar por activo, colaborador, serial..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-10"
          />
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="input-field w-full sm:w-48"
        >
          <option value="active">Activas</option>
          <option value="returned">Devueltas</option>
          <option value="">Todas</option>
        </select>
      </div>

      {/* Tabla */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left py-3 px-4 font-medium text-gray-600">Activo</th>
                <th className="text-left py-3 px-4 font-medium text-gray-600">Colaborador</th>
                <th className="text-left py-3 px-4 font-medium text-gray-600">Fecha Asignación</th>
                <th className="text-left py-3 px-4 font-medium text-gray-600">Fecha Devolución</th>
                <th className="text-left py-3 px-4 font-medium text-gray-600">Estado</th>
                <th className="text-right py-3 px-4 font-medium text-gray-600">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-gray-400">Cargando...</td>
                </tr>
              ) : assignments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-gray-400">
                    <ArrowLeftRight className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    No hay asignaciones
                  </td>
                </tr>
              ) : (
                assignments.map((a) => (
                  <tr key={a.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <Package className="w-4 h-4 text-gray-400" />
                        <div>
                          <p className="font-medium text-gray-900">
                            {a.asset?.internalCode} — {a.asset?.brand} {a.asset?.model}
                          </p>
                          <p className="text-xs text-gray-500">{a.asset?.serialNumber}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-gray-400" />
                        <div>
                          <p className="font-medium text-gray-900">
                            {a.employee?.firstName} {a.employee?.lastName}
                          </p>
                          <p className="text-xs text-gray-500">{a.employee?.position}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-gray-600">{formatDate(a.assignedAt)}</td>
                    <td className="py-3 px-4 text-gray-600">{formatDate(a.returnedAt)}</td>
                    <td className="py-3 px-4">
                      {a.returnedAt ? (
                        <span className="badge bg-gray-100 text-gray-700">Devuelto</span>
                      ) : (
                        <span className="badge bg-green-100 text-green-700">Activa</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {!a.returnedAt && (
                        <button
                          onClick={() => openReturnModal(a)}
                          className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1 ml-auto"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Devolver
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Modal Asignar ──────────────────────────────────────── */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Asignar Activo</h3>
            <form onSubmit={handleAssign} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Activo disponible</label>
                <select
                  value={assignForm.assetId}
                  onChange={(e) => setAssignForm({ ...assignForm, assetId: e.target.value })}
                  className="input-field"
                  required
                >
                  <option value="">Seleccionar activo...</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.internalCode} — {a.brand} {a.model} ({a.serialNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Colaborador</label>
                <select
                  value={assignForm.employeeId}
                  onChange={(e) => setAssignForm({ ...assignForm, employeeId: e.target.value })}
                  className="input-field"
                  required
                >
                  <option value="">Seleccionar colaborador...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.employeeCode} — {emp.firstName} {emp.lastName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notas (opcional)</label>
                <textarea
                  value={assignForm.notes}
                  onChange={(e) => setAssignForm({ ...assignForm, notes: e.target.value })}
                  className="input-field"
                  rows={2}
                  placeholder="Notas sobre la asignación..."
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowAssignModal(false)} className="btn-secondary flex-1">
                  Cancelar
                </button>
                <button type="submit" className="btn-primary flex-1">
                  Asignar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal Devolver ─────────────────────────────────────── */}
      {showReturnModal && selectedAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Devolver Activo</h3>
            <p className="text-sm text-gray-500 mb-4">
              {selectedAssignment.asset?.internalCode} — {selectedAssignment.asset?.brand} {selectedAssignment.asset?.model}
              <br />
              Asignado a: {selectedAssignment.employee?.firstName} {selectedAssignment.employee?.lastName}
            </p>
            <form onSubmit={handleReturn} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Condición al devolver</label>
                <select
                  value={returnForm.conditionOnReturn}
                  onChange={(e) => setReturnForm({ ...returnForm, conditionOnReturn: e.target.value })}
                  className="input-field"
                >
                  <option value="">Sin cambio</option>
                  <option value="NEW">Nuevo</option>
                  <option value="GOOD">Bueno</option>
                  <option value="FAIR">Regular</option>
                  <option value="POOR">Malo</option>
                  <option value="DAMAGED">Dañado</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notas (opcional)</label>
                <textarea
                  value={returnForm.notes}
                  onChange={(e) => setReturnForm({ ...returnForm, notes: e.target.value })}
                  className="input-field"
                  rows={2}
                  placeholder="Observaciones sobre la devolución..."
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowReturnModal(false)} className="btn-secondary flex-1">
                  Cancelar
                </button>
                <button type="submit" className="btn-primary flex-1">
                  Confirmar Devolución
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
