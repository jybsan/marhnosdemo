import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { ArrowLeft, Monitor, Laptop, Printer, Cpu, HardDrive, MemoryStick, Calendar, MapPin, User, Clock, UserPlus, RotateCcw, X } from 'lucide-react';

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
  IN_REPAIR: 'En reparacion',
  RETIRED: 'De baja',
  LOST: 'Extraviado',
  IN_TRANSIT: 'En transito',
};

const conditionLabels = {
  NEW: 'Nuevo',
  GOOD: 'Bueno',
  FAIR: 'Regular',
  POOR: 'Malo',
  DAMAGED: 'Danado',
};

const conditionOptions = Object.entries(conditionLabels);

function fmt(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('es-GT', { year: 'numeric', month: 'short', day: 'numeric' });
}

function currency(amount) {
  if (amount == null) return '—';
  return `Q ${Number(amount).toLocaleString('es-GT', { minimumFractionDigits: 2 })}`;
}

export default function AssetDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isOperator } = useAuth();
  const [asset, setAsset] = useState(null);
  const [loading, setLoading] = useState(true);

  // Assignment modal
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [assignForm, setAssignForm] = useState({ employeeId: '', notes: '', conditionOnAssign: '' });
  const [assigning, setAssigning] = useState(false);

  // Return modal
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnForm, setReturnForm] = useState({ notes: '', conditionOnReturn: '' });
  const [returning, setReturning] = useState(false);

  async function loadAsset() {
    try {
      const { data } = await api.get(`/assets/${id}`);
      setAsset(data);
    } catch (err) {
      console.error('Error loading asset:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAsset();
  }, [id]);

  // Load employees for assignment dropdown
  async function openAssignModal() {
    try {
      const { data } = await api.get('/employees?limit=200');
      setEmployees(data.data || []);
    } catch (err) {
      console.error('Error loading employees:', err);
    }
    setAssignForm({ employeeId: '', notes: '', conditionOnAssign: asset?.condition || '' });
    setShowAssignModal(true);
  }

  async function handleAssign(e) {
    e.preventDefault();
    if (!assignForm.employeeId) {
      toast.error('Selecciona un colaborador');
      return;
    }
    setAssigning(true);
    try {
      await api.post('/assignments/assign', {
        assetId: id,
        employeeId: assignForm.employeeId,
        notes: assignForm.notes || undefined,
        conditionOnAssign: assignForm.conditionOnAssign || undefined,
      });
      toast.success('Activo asignado exitosamente');
      setShowAssignModal(false);
      setLoading(true);
      loadAsset();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al asignar');
    } finally {
      setAssigning(false);
    }
  }

  function openReturnModal() {
    setReturnForm({ notes: '', conditionOnReturn: asset?.condition || '' });
    setShowReturnModal(true);
  }

  async function handleReturn(e) {
    e.preventDefault();
    const currentAssignment = asset.assignments?.find((a) => !a.returnedAt);
    if (!currentAssignment) return;

    setReturning(true);
    try {
      await api.post('/assignments/return', {
        assignmentId: currentAssignment.id,
        notes: returnForm.notes || undefined,
        conditionOnReturn: returnForm.conditionOnReturn || undefined,
      });
      toast.success('Activo devuelto exitosamente');
      setShowReturnModal(false);
      setLoading(true);
      loadAsset();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al devolver');
    } finally {
      setReturning(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
      </div>
    );
  }

  if (!asset) {
    return (
      <div className="text-center py-16">
        <p className="text-gray-500">Activo no encontrado</p>
        <button onClick={() => navigate('/assets')} className="btn-primary mt-4">Volver</button>
      </div>
    );
  }

  const currentAssignment = asset.assignments?.find((a) => !a.returnedAt);
  const pastAssignments = asset.assignments?.filter((a) => a.returnedAt) || [];

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <button onClick={() => navigate('/assets')} className="flex items-center gap-2 text-sm text-gray-500 hover:text-primary-600">
        <ArrowLeft className="w-4 h-4" />
        Volver a Inventario
      </button>

      {/* Header */}
      <div className="card">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <span className="font-mono text-sm bg-gray-100 px-2 py-1 rounded">{asset.internalCode}</span>
              <span className={`badge ${statusColors[asset.status]}`}>{statusLabels[asset.status]}</span>
            </div>
            <h2 className="text-2xl font-bold">{asset.brand} {asset.model}</h2>
            {asset.name && <p className="text-gray-500">{asset.name}</p>}
            <p className="text-sm text-gray-400 mt-1">{asset.assetType?.name}</p>
          </div>

          <div className="flex flex-col gap-2">
            {/* Assignment action buttons */}
            {isOperator && asset.status === 'AVAILABLE' && (
              <button
                onClick={openAssignModal}
                className="btn-primary flex items-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                Asignar
              </button>
            )}

            {isOperator && asset.status === 'ASSIGNED' && currentAssignment && (
              <button
                onClick={openReturnModal}
                className="flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg hover:bg-amber-100 transition-colors font-medium text-sm"
              >
                <RotateCcw className="w-4 h-4" />
                Devolver
              </button>
            )}

            {currentAssignment && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3">
                <p className="text-xs text-blue-600 font-medium mb-1">Asignado a</p>
                <Link
                  to={`/employees/${currentAssignment.employee?.id}`}
                  className="font-semibold text-blue-800 hover:underline"
                >
                  {currentAssignment.employee?.firstName} {currentAssignment.employee?.lastName}
                </Link>
                <p className="text-xs text-blue-600">{currentAssignment.employee?.position}</p>
                <p className="text-xs text-blue-500 mt-1">Desde {fmt(currentAssignment.assignedAt)}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Info Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Especificaciones */}
        <div className="card">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Especificaciones</h3>
          <dl className="space-y-3 text-sm">
            {asset.serialNumber && (
              <div className="flex justify-between">
                <dt className="text-gray-500">Numero de serie</dt>
                <dd className="font-mono text-xs">{asset.serialNumber}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-gray-500">Condicion</dt>
              <dd>{conditionLabels[asset.condition] || asset.condition}</dd>
            </div>
            {asset.processor && (
              <div className="flex justify-between">
                <dt className="text-gray-500">Procesador</dt>
                <dd>{asset.processor}</dd>
              </div>
            )}
            {asset.ramGb && (
              <div className="flex justify-between">
                <dt className="text-gray-500">RAM</dt>
                <dd>{asset.ramGb} GB</dd>
              </div>
            )}
            {asset.storageGb && (
              <div className="flex justify-between">
                <dt className="text-gray-500">Almacenamiento</dt>
                <dd>{asset.storageGb} GB {asset.storageType || ''}</dd>
              </div>
            )}
            {asset.screenSize && (
              <div className="flex justify-between">
                <dt className="text-gray-500">Pantalla</dt>
                <dd>{asset.screenSize}</dd>
              </div>
            )}
            {asset.os && (
              <div className="flex justify-between">
                <dt className="text-gray-500">Sistema operativo</dt>
                <dd>{asset.os}</dd>
              </div>
            )}
            {asset.printType && (
              <div className="flex justify-between">
                <dt className="text-gray-500">Tipo impresion</dt>
                <dd>{asset.printType}</dd>
              </div>
            )}
            {asset.location && (
              <div className="flex justify-between">
                <dt className="text-gray-500">Ubicacion</dt>
                <dd>{asset.location.name}</dd>
              </div>
            )}
          </dl>
        </div>

        {/* Compra y Garantia */}
        <div className="card">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Compra y Garantia</h3>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-gray-500">Fecha compra</dt>
              <dd>{fmt(asset.purchaseDate)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Precio</dt>
              <dd className="font-semibold">{currency(asset.purchasePrice)}</dd>
            </div>
            {asset.invoiceNumber && (
              <div className="flex justify-between">
                <dt className="text-gray-500">No. Factura</dt>
                <dd>{asset.invoiceNumber}</dd>
              </div>
            )}
            {asset.supplier && (
              <div className="flex justify-between">
                <dt className="text-gray-500">Proveedor</dt>
                <dd>{asset.supplier}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-gray-500">Fin garantia</dt>
              <dd className={asset.warrantyEnd && new Date(asset.warrantyEnd) < new Date() ? 'text-red-600 font-medium' : ''}>
                {fmt(asset.warrantyEnd)}
                {asset.warrantyEnd && new Date(asset.warrantyEnd) < new Date() && ' (vencida)'}
              </dd>
            </div>
            {asset.warrantyProvider && (
              <div className="flex justify-between">
                <dt className="text-gray-500">Proveedor garantia</dt>
                <dd>{asset.warrantyProvider}</dd>
              </div>
            )}
          </dl>

          {/* Red / AD */}
          {(asset.adComputerName || asset.ipAddress || asset.macAddress) && (
            <>
              <h3 className="text-sm font-semibold text-gray-700 mt-6 mb-4">Red / Active Directory</h3>
              <dl className="space-y-3 text-sm">
                {asset.adComputerName && (
                  <div className="flex justify-between">
                    <dt className="text-gray-500">Nombre AD</dt>
                    <dd className="font-mono text-xs">{asset.adComputerName}</dd>
                  </div>
                )}
                {asset.ipAddress && (
                  <div className="flex justify-between">
                    <dt className="text-gray-500">IP</dt>
                    <dd className="font-mono text-xs">{asset.ipAddress}</dd>
                  </div>
                )}
                {asset.macAddress && (
                  <div className="flex justify-between">
                    <dt className="text-gray-500">MAC</dt>
                    <dd className="font-mono text-xs">{asset.macAddress}</dd>
                  </div>
                )}
              </dl>
            </>
          )}
        </div>
      </div>

      {/* Notas */}
      {asset.notes && (
        <div className="card">
          <h3 className="text-sm font-semibold text-gray-700 mb-2">Notas</h3>
          <p className="text-sm text-gray-600 whitespace-pre-line">{asset.notes}</p>
        </div>
      )}

      {/* Timeline de asignaciones */}
      <div className="card">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">
          Historial de Asignaciones ({(asset.assignments || []).length})
        </h3>

        {asset.assignments?.length === 0 ? (
          <p className="text-sm text-gray-400">Este activo nunca ha sido asignado.</p>
        ) : (
          <div className="relative">
            <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-200" />

            <div className="space-y-6">
              {asset.assignments.map((a, idx) => {
                const isCurrent = !a.returnedAt;
                return (
                  <div key={a.id} className="relative pl-10">
                    <div className={`absolute left-2.5 w-3 h-3 rounded-full border-2 ${isCurrent ? 'bg-blue-500 border-blue-500' : 'bg-white border-gray-400'}`} />

                    <div className={`p-3 rounded-lg border ${isCurrent ? 'bg-blue-50 border-blue-200' : 'bg-gray-50 border-gray-200'}`}>
                      <div className="flex items-center justify-between mb-1">
                        <Link
                          to={`/employees/${a.employee?.id}`}
                          className="font-medium text-sm hover:underline"
                        >
                          {a.employee?.firstName} {a.employee?.lastName}
                        </Link>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${isCurrent ? 'bg-blue-100 text-blue-700' : 'bg-gray-200 text-gray-600'}`}>
                          {isCurrent ? 'Asignacion actual' : 'Devuelto'}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500">{a.employee?.position}</p>

                      <div className="flex gap-4 mt-2 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Asignado: {fmt(a.assignedAt)}
                        </span>
                        {a.returnedAt && (
                          <span>Devuelto: {fmt(a.returnedAt)}</span>
                        )}
                      </div>

                      {a.assignNotes && (
                        <p className="text-xs text-gray-500 mt-1 italic">"{a.assignNotes}"</p>
                      )}
                      {a.returnNotes && (
                        <p className="text-xs text-gray-500 mt-1 italic">Devolucion: "{a.returnNotes}"</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ── MODAL ASIGNAR ─────────────────────────────── */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-10 bg-black/40 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h3 className="text-lg font-semibold">Asignar Activo</h3>
              <button onClick={() => setShowAssignModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssign} className="p-6 space-y-4">
              <div className="bg-gray-50 rounded-lg p-3 text-sm">
                <p className="font-medium">{asset.brand} {asset.model}</p>
                <p className="text-gray-500 font-mono text-xs">{asset.internalCode}</p>
              </div>

              <div>
                <label className="label">Colaborador *</label>
                <select
                  value={assignForm.employeeId}
                  onChange={(e) => setAssignForm({ ...assignForm, employeeId: e.target.value })}
                  className="input-field"
                  required
                >
                  <option value="">Seleccionar colaborador...</option>
                  {employees.filter(e => e.isActive).map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName} ({emp.employeeCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Condicion al entregar</label>
                <select
                  value={assignForm.conditionOnAssign}
                  onChange={(e) => setAssignForm({ ...assignForm, conditionOnAssign: e.target.value })}
                  className="input-field"
                >
                  {conditionOptions.map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Notas de asignacion</label>
                <textarea
                  value={assignForm.notes}
                  onChange={(e) => setAssignForm({ ...assignForm, notes: e.target.value })}
                  className="input-field"
                  rows={2}
                  placeholder="Observaciones al momento de entregar..."
                />
              </div>
            </form>

            <div className="flex justify-end gap-3 px-6 py-4 border-t bg-gray-50 rounded-b-xl">
              <button onClick={() => setShowAssignModal(false)} className="btn-secondary">
                Cancelar
              </button>
              <button onClick={handleAssign} disabled={assigning} className="btn-primary">
                {assigning ? 'Asignando...' : 'Asignar Activo'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL DEVOLVER ─────────────────────────────── */}
      {showReturnModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-10 bg-black/40 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h3 className="text-lg font-semibold">Devolver Activo</h3>
              <button onClick={() => setShowReturnModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReturn} className="p-6 space-y-4">
              <div className="bg-gray-50 rounded-lg p-3 text-sm">
                <p className="font-medium">{asset.brand} {asset.model}</p>
                <p className="text-gray-500 font-mono text-xs">{asset.internalCode}</p>
                {currentAssignment && (
                  <p className="text-blue-600 mt-1">
                    Asignado a: {currentAssignment.employee?.firstName} {currentAssignment.employee?.lastName}
                  </p>
                )}
              </div>

              <div>
                <label className="label">Condicion al devolver</label>
                <select
                  value={returnForm.conditionOnReturn}
                  onChange={(e) => setReturnForm({ ...returnForm, conditionOnReturn: e.target.value })}
                  className="input-field"
                >
                  {conditionOptions.map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Notas de devolucion</label>
                <textarea
                  value={returnForm.notes}
                  onChange={(e) => setReturnForm({ ...returnForm, notes: e.target.value })}
                  className="input-field"
                  rows={2}
                  placeholder="Observaciones al momento de recibir..."
                />
              </div>
            </form>

            <div className="flex justify-end gap-3 px-6 py-4 border-t bg-gray-50 rounded-b-xl">
              <button onClick={() => setShowReturnModal(false)} className="btn-secondary">
                Cancelar
              </button>
              <button onClick={handleReturn} disabled={returning} className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 font-medium text-sm">
                {returning ? 'Procesando...' : 'Confirmar Devolucion'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
