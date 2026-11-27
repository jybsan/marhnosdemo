import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { Plus, Search, X, Eye, Download } from 'lucide-react';

const emptyForm = {
  employeeCode: '',
  firstName: '',
  lastName: '',
  dpiNumber: '',
  email: '',
  phone: '',
  position: '',
  departmentId: '',
  hireDate: '',
};

export default function EmployeesPage() {
  const [employees, setEmployees] = useState([]);
  const [pagination, setPagination] = useState({});
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const { isOperator } = useAuth();
  const navigate = useNavigate();

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  // Catalogs
  const [departments, setDepartments] = useState([]);

  async function loadEmployees(page = 1) {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 20 });
      if (search) params.set('search', search);
      if (departmentFilter) params.set('departmentId', departmentFilter);
      if (activeFilter !== '') params.set('active', activeFilter);
      const { data } = await api.get(`/employees?${params}`);
      setEmployees(data.data);
      setPagination(data.pagination);
    } catch (err) {
      console.error('Error loading employees:', err);
    } finally {
      setLoading(false);
    }
  }

  async function loadDepartments() {
    try {
      const { data } = await api.get('/catalogs/departments');
      setDepartments(data);
    } catch (err) {
      console.error('Error loading departments:', err);
    }
  }

  useEffect(() => {
    loadEmployees();
    loadDepartments();
  }, [departmentFilter, activeFilter]);

  function handleSearch(e) {
    e.preventDefault();
    loadEmployees(1);
  }

  function handleExportCSV() {
    const headers = ['Codigo', 'Nombres', 'Apellidos', 'DPI', 'Email', 'Telefono', 'Puesto', 'Departamento', 'Estado', 'Activos asignados'];
    const rows = employees.map((e) => [
      e.employeeCode || '',
      e.firstName || '',
      e.lastName || '',
      e.dpiNumber || '',
      e.email || '',
      e.phone || '',
      e.position || '',
      e.department?.name || '',
      e.isActive ? 'Activo' : 'Inactivo',
      e._count?.assignments ?? 0,
    ]);
    const csv = '﻿' + [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `colaboradores_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function openCreate() {
    setEditingEmployee(null);
    setForm(emptyForm);
    setShowModal(true);
  }

  function openEdit(emp) {
    setEditingEmployee(emp);
    setForm({
      employeeCode: emp.employeeCode || '',
      firstName: emp.firstName || '',
      lastName: emp.lastName || '',
      dpiNumber: emp.dpiNumber || '',
      email: emp.email || '',
      phone: emp.phone || '',
      position: emp.position || '',
      departmentId: emp.departmentId || '',
      hireDate: emp.hireDate ? emp.hireDate.substring(0, 10) : '',
    });
    setShowModal(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form.employeeCode || !form.firstName || !form.lastName) {
      toast.error('Completa los campos obligatorios');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        departmentId: form.departmentId || null,
        hireDate: form.hireDate ? new Date(form.hireDate).toISOString() : null,
        dpiNumber: form.dpiNumber || null,
        email: form.email || null,
        phone: form.phone || null,
        position: form.position || null,
      };

      if (editingEmployee) {
        await api.put(`/employees/${editingEmployee.id}`, payload);
        toast.success('Colaborador actualizado');
      } else {
        await api.post('/employees', payload);
        toast.success('Colaborador creado');
      }

      setShowModal(false);
      loadEmployees();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Colaboradores</h2>
          <p className="text-sm text-gray-500">
            {pagination.total ?? 0} colaboradores registrados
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
              Nuevo Colaborador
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
              placeholder="Buscar por nombre, código, email, usuario AD..."
              className="input-field pl-10"
            />
          </form>
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="input-field sm:w-48"
          >
            <option value="">Todos los departamentos</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <select
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value)}
            className="input-field sm:w-40"
          >
            <option value="">Todos</option>
            <option value="true">Activos</option>
            <option value="false">Inactivos</option>
          </select>
        </div>
      </div>

      {/* Grid de colaboradores */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
          </div>
        ) : employees.length === 0 ? (
          <p className="col-span-full text-center text-gray-400 py-8">
            No se encontraron colaboradores
          </p>
        ) : (
          employees.map((emp) => (
            <div key={emp.id} className="card hover:shadow-md transition-shadow">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center font-semibold">
                  {emp.firstName?.charAt(0)}{emp.lastName?.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold truncate">
                    {emp.firstName} {emp.lastName}
                  </p>
                  <p className="text-sm text-gray-500 truncate">{emp.position || 'Sin puesto'}</p>
                  <p className="text-xs text-gray-400">{emp.department?.name || 'Sin departamento'}</p>
                </div>
                <div className="text-right">
                  <span className={`badge ${emp.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                    {emp.isActive ? 'Activo' : 'Inactivo'}
                  </span>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-sm">
                <span className="text-gray-500 font-mono text-xs">{emp.employeeCode}</span>
                <div className="flex items-center gap-2">
                  <span className="text-primary-600 font-medium">
                    {emp._count?.assignments || 0} activos
                  </span>
                  <button
                    onClick={() => navigate(`/employees/${emp.id}`)}
                    className="text-primary-600 hover:text-primary-800 p-1"
                    title="Ver detalle"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  {isOperator && (
                    <button
                      onClick={() => openEdit(emp)}
                      className="text-gray-500 hover:text-gray-700 text-xs"
                    >
                      Editar
                    </button>
                  )}
                </div>
              </div>

              {emp.adUsername && (
                <p className="text-xs text-gray-400 mt-1">AD: {emp.adUsername}</p>
              )}
            </div>
          ))
        )}
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">
            Página {pagination.page} de {pagination.totalPages}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => loadEmployees(pagination.page - 1)}
              disabled={!pagination.hasPrev}
              className="btn-secondary text-sm"
            >
              Anterior
            </button>
            <button
              onClick={() => loadEmployees(pagination.page + 1)}
              disabled={!pagination.hasNext}
              className="btn-secondary text-sm"
            >
              Siguiente
            </button>
          </div>
        </div>
      )}

      {/* ── MODAL CREAR/EDITAR ─────────────────────────────── */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-10 bg-black/40 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg mx-4 my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h3 className="text-lg font-semibold">
                {editingEmployee ? 'Editar Colaborador' : 'Nuevo Colaborador'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Código *</label>
                  <input
                    type="text"
                    value={form.employeeCode}
                    onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
                    className="input-field"
                    placeholder="EMP-004"
                    required
                  />
                </div>
                <div>
                  <label className="label">DPI</label>
                  <input
                    type="text"
                    value={form.dpiNumber}
                    onChange={(e) => setForm({ ...form, dpiNumber: e.target.value })}
                    className="input-field"
                    placeholder="1234567890101"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Nombres *</label>
                  <input
                    type="text"
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                    className="input-field"
                    required
                  />
                </div>
                <div>
                  <label className="label">Apellidos *</label>
                  <input
                    type="text"
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                    className="input-field"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label">Teléfono</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Puesto</label>
                  <input
                    type="text"
                    value={form.position}
                    onChange={(e) => setForm({ ...form, position: e.target.value })}
                    className="input-field"
                    placeholder="Analista de Sistemas"
                  />
                </div>
                <div>
                  <label className="label">Departamento</label>
                  <select
                    value={form.departmentId}
                    onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                    className="input-field"
                  >
                    <option value="">Sin departamento</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="label">Fecha de ingreso</label>
                <input
                  type="date"
                  value={form.hireDate}
                  onChange={(e) => setForm({ ...form, hireDate: e.target.value })}
                  className="input-field"
                />
              </div>
            </form>

            <div className="flex justify-end gap-3 px-6 py-4 border-t bg-gray-50 rounded-b-xl">
              <button onClick={() => setShowModal(false)} className="btn-secondary">
                Cancelar
              </button>
              <button onClick={handleSave} disabled={saving} className="btn-primary">
                {saving ? 'Guardando...' : editingEmployee ? 'Actualizar' : 'Crear Colaborador'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
