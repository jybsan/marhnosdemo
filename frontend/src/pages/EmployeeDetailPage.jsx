import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../lib/api';
import toast from 'react-hot-toast';
import { ArrowLeft, FileText, Package, Clock, Download } from 'lucide-react';

const statusLabels = {
  AVAILABLE: 'Disponible',
  ASSIGNED: 'Asignado',
  IN_REPAIR: 'En reparación',
  RETIRED: 'De baja',
  LOST: 'Extraviado',
  IN_TRANSIT: 'En tránsito',
};

function fmt(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('es-GT', { year: 'numeric', month: 'short', day: 'numeric' });
}

function fmtLong(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('es-GT', {
    year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function EmployeeDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const { data } = await api.get(`/employees/${id}`);
        setEmployee(data);
      } catch (err) {
        console.error('Error loading employee:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  async function generatePDF() {
    setGenerating(true);
    try {
      const { data } = await api.post(`/responsibility-sheets/generate/${id}`);
      // Generar PDF con pdfmake en el navegador
      const pdfMake = (await import('pdfmake/build/pdfmake')).default;
      const pdfFonts = (await import('pdfmake/build/vfs_fonts')).default;
      pdfMake.vfs = pdfFonts.pdfMake ? pdfFonts.pdfMake.vfs : pdfFonts.vfs;

      const docDefinition = buildPdfDefinition(data);
      pdfMake.createPdf(docDefinition).download(
        `Hoja_Responsabilidad_${data.sheet.sheetNumber}_${data.employee.lastName}.pdf`
      );

      toast.success(`Hoja ${data.sheet.sheetNumber} generada`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al generar PDF');
    } finally {
      setGenerating(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="text-center py-16">
        <p className="text-gray-500">Colaborador no encontrado</p>
        <button onClick={() => navigate('/employees')} className="btn-primary mt-4">Volver</button>
      </div>
    );
  }

  const activeAssignments = employee.assignments || [];

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <button onClick={() => navigate('/employees')} className="flex items-center gap-2 text-sm text-gray-500 hover:text-primary-600">
        <ArrowLeft className="w-4 h-4" />
        Volver a Colaboradores
      </button>

      {/* Header */}
      <div className="card">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center text-xl font-semibold">
              {employee.firstName?.charAt(0)}{employee.lastName?.charAt(0)}
            </div>
            <div>
              <h2 className="text-2xl font-bold">{employee.firstName} {employee.lastName}</h2>
              <p className="text-gray-500">{employee.position || 'Sin puesto'}</p>
              <div className="flex flex-wrap gap-3 mt-2 text-sm text-gray-500">
                <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">{employee.employeeCode}</span>
                {employee.department && (
                  <span>{employee.department.name}</span>
                )}
                <span className={`badge ${employee.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                  {employee.isActive ? 'Activo' : 'Inactivo'}
                </span>
              </div>
            </div>
          </div>

          {/* Botón PDF */}
          {activeAssignments.length > 0 && (
            <button
              onClick={generatePDF}
              disabled={generating}
              className="btn-primary flex items-center gap-2"
            >
              <FileText className="w-4 h-4" />
              {generating ? 'Generando...' : 'Hoja de Responsabilidad'}
            </button>
          )}
        </div>
      </div>

      {/* Info del colaborador */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Información Personal</h3>
          <dl className="space-y-3 text-sm">
            {employee.email && (
              <div className="flex justify-between">
                <dt className="text-gray-500">Email</dt>
                <dd>{employee.email}</dd>
              </div>
            )}
            {employee.phone && (
              <div className="flex justify-between">
                <dt className="text-gray-500">Teléfono</dt>
                <dd>{employee.phone}</dd>
              </div>
            )}
            {employee.dpiNumber && (
              <div className="flex justify-between">
                <dt className="text-gray-500">DPI</dt>
                <dd className="font-mono text-xs">{employee.dpiNumber}</dd>
              </div>
            )}
            {employee.hireDate && (
              <div className="flex justify-between">
                <dt className="text-gray-500">Fecha ingreso</dt>
                <dd>{fmt(employee.hireDate)}</dd>
              </div>
            )}
            {employee.adUsername && (
              <div className="flex justify-between">
                <dt className="text-gray-500">Usuario AD</dt>
                <dd className="font-mono text-xs">{employee.adUsername}</dd>
              </div>
            )}
          </dl>
        </div>

        {/* Resumen de activos */}
        <div className="card">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">
            Activos Asignados ({activeAssignments.length})
          </h3>
          {activeAssignments.length === 0 ? (
            <p className="text-sm text-gray-400">No tiene activos asignados actualmente.</p>
          ) : (
            <div className="space-y-3">
              {activeAssignments.map((a) => (
                <Link
                  key={a.id}
                  to={`/assets/${a.asset?.id}`}
                  className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-colors"
                >
                  <Package className="w-5 h-5 text-gray-400" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">
                      {a.asset?.brand} {a.asset?.model}
                    </p>
                    <p className="text-xs text-gray-500">
                      {a.asset?.internalCode} · {a.asset?.assetType?.name}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-400">Desde</p>
                    <p className="text-xs text-gray-600">{fmt(a.assignedAt)}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Hojas de responsabilidad anteriores */}
      {employee.responsibilitySheets?.length > 0 && (
        <div className="card">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">
            Hojas de Responsabilidad Anteriores
          </h3>
          <div className="space-y-2">
            {employee.responsibilitySheets.map((sheet) => (
              <div key={sheet.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50 border">
                <div className="flex items-center gap-3">
                  <FileText className="w-4 h-4 text-gray-400" />
                  <div>
                    <p className="text-sm font-medium">{sheet.sheetNumber}</p>
                    <p className="text-xs text-gray-500">{fmtLong(sheet.generatedAt)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Genera la definición del PDF con pdfmake
 */
function buildPdfDefinition(data) {
  const { company, employee, assets, sheet, clauseText } = data;

  return {
    pageSize: 'LETTER',
    pageMargins: [40, 60, 40, 60],
    content: [
      // Encabezado de la empresa
      {
        columns: [
          {
            text: company.name,
            style: 'companyName',
            width: '*',
          },
          {
            text: [
              { text: 'HOJA DE RESPONSABILIDAD\n', style: 'title' },
              { text: sheet.sheetNumber, style: 'sheetNumber' },
            ],
            alignment: 'right',
            width: 'auto',
          },
        ],
      },
      { text: company.address || '', style: 'companyDetail' },
      { text: `Tel: ${company.phone || ''}  |  ${company.email || ''}`, style: 'companyDetail' },
      { canvas: [{ type: 'line', x1: 0, y1: 5, x2: 535, y2: 5, lineWidth: 1.5, lineColor: '#1e40af' }] },

      // Datos del colaborador
      { text: '\nDATOS DEL COLABORADOR', style: 'sectionTitle' },
      {
        columns: [
          {
            width: '50%',
            stack: [
              { text: [{ text: 'Nombre: ', bold: true }, `${employee.firstName} ${employee.lastName}`], margin: [0, 2] },
              { text: [{ text: 'Código: ', bold: true }, employee.employeeCode], margin: [0, 2] },
              { text: [{ text: 'DPI: ', bold: true }, employee.dpiNumber || 'N/A'], margin: [0, 2] },
            ],
          },
          {
            width: '50%',
            stack: [
              { text: [{ text: 'Puesto: ', bold: true }, employee.position || 'N/A'], margin: [0, 2] },
              { text: [{ text: 'Departamento: ', bold: true }, employee.department || 'N/A'], margin: [0, 2] },
              { text: [{ text: 'Email: ', bold: true }, employee.email || 'N/A'], margin: [0, 2] },
            ],
          },
        ],
        fontSize: 9,
        margin: [0, 5, 0, 10],
      },

      // Tabla de activos
      { text: 'ACTIVOS ASIGNADOS', style: 'sectionTitle' },
      {
        table: {
          headerRows: 1,
          widths: ['auto', '*', 'auto', 'auto', 'auto', 'auto'],
          body: [
            [
              { text: 'No.', style: 'tableHeader' },
              { text: 'Descripción', style: 'tableHeader' },
              { text: 'Código', style: 'tableHeader' },
              { text: 'Serie', style: 'tableHeader' },
              { text: 'Condición', style: 'tableHeader' },
              { text: 'Fecha Asign.', style: 'tableHeader' },
            ],
            ...assets.map((a, i) => [
              { text: i + 1, alignment: 'center', fontSize: 8 },
              { text: `${a.brand} ${a.model}\n${a.type || ''}`, fontSize: 8 },
              { text: a.internalCode, fontSize: 8 },
              { text: a.serialNumber || 'N/A', fontSize: 8 },
              { text: a.condition || 'N/A', fontSize: 8 },
              { text: a.assignedAt ? new Date(a.assignedAt).toLocaleDateString('es-GT') : '', fontSize: 8 },
            ]),
          ],
        },
        layout: {
          fillColor: (rowIndex) => rowIndex === 0 ? '#1e40af' : (rowIndex % 2 === 0 ? '#f3f4f6' : null),
          hLineColor: () => '#d1d5db',
          vLineColor: () => '#d1d5db',
        },
        margin: [0, 5, 0, 15],
      },

      // Cláusula de responsabilidad
      { text: 'CLÁUSULA DE RESPONSABILIDAD', style: 'sectionTitle' },
      {
        text: clauseText || 'El colaborador se compromete a hacer uso adecuado de los activos asignados.',
        fontSize: 8,
        alignment: 'justify',
        margin: [0, 5, 0, 20],
        italics: true,
      },

      // Fecha de generación
      {
        text: `Fecha de emisión: ${new Date(sheet.generatedAt).toLocaleDateString('es-GT', { year: 'numeric', month: 'long', day: 'numeric' })}`,
        fontSize: 8,
        margin: [0, 0, 0, 30],
      },

      // Firmas
      {
        columns: [
          {
            width: '45%',
            stack: [
              { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 200, y2: 0, lineWidth: 1 }] },
              { text: `${employee.firstName} ${employee.lastName}`, alignment: 'center', fontSize: 9, bold: true, margin: [0, 5, 0, 0] },
              { text: 'Colaborador', alignment: 'center', fontSize: 8, color: '#6b7280' },
            ],
            alignment: 'center',
          },
          { width: '10%', text: '' },
          {
            width: '45%',
            stack: [
              { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 200, y2: 0, lineWidth: 1 }] },
              { text: 'Departamento de TI', alignment: 'center', fontSize: 9, bold: true, margin: [0, 5, 0, 0] },
              { text: 'Responsable de activos', alignment: 'center', fontSize: 8, color: '#6b7280' },
            ],
            alignment: 'center',
          },
        ],
      },
    ],
    styles: {
      companyName: { fontSize: 16, bold: true, color: '#1e40af' },
      companyDetail: { fontSize: 8, color: '#6b7280', margin: [0, 1] },
      title: { fontSize: 14, bold: true, color: '#1e40af' },
      sheetNumber: { fontSize: 10, color: '#6b7280' },
      sectionTitle: { fontSize: 10, bold: true, color: '#1e40af', margin: [0, 10, 0, 5] },
      tableHeader: { fontSize: 8, bold: true, color: '#ffffff', fillColor: '#1e40af' },
    },
  };
}
