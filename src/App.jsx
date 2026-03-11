import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import {
    Upload,
    FileDown,
    FileText,
    CheckCircle2,
    AlertCircle,
    Zap,
    ShieldCheck,
    Clock,
    ChevronRight,
    Database,
    FileSpreadsheet
} from 'lucide-react';

const API_URL = 'http://localhost:8000';

function App() {
    const [file, setFile] = useState(null);
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState([]);
    const [error, setError] = useState(null);
    const [selectedInvoice, setSelectedInvoice] = useState(null);

    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile && selectedFile.type === 'application/pdf') {
            setFile(selectedFile);
            setError(null);
        } else {
            setError('Por favor, suba un archivo PDF válido.');
        }
    };

    const analyzeInvoice = async () => {
        if (!file) return;

        setLoading(true);
        setError(null);

        const formData = new FormData();
        formData.append('file', file);

        try {
            const response = await fetch(`${API_URL}/procesar`, {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) throw new Error('Error al analizar la boleta. Inténtalo de nuevo.');

            const result = await response.json();
            setResults([result.data, ...results]);
            setSelectedInvoice(result.data);
            setFile(null);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const downloadCSV = () => {
        if (results.length === 0) return;

        const headers = ['Emisor', 'RUT Emisor', 'Fecha', 'Tipo', 'Nº Factura', 'Neto', 'IVA', 'Monto Total'];
        const rows = results.map(r => [
            r.emisor.nombre,
            r.emisor.rut,
            r.documento.fecha,
            r.documento.tipo,
            r.documento.id,
            r.totales.neto,
            r.totales.iva,
            r.totales.total
        ]);

        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `extraccion_completa_${new Date().getTime()}.csv`);
        link.click();
    };

    const downloadExcel = () => {
        if (results.length === 0) return;

        // Hoja de Resumen
        const summaryData = results.map(r => ({
            "Empresa Emisora": r.emisor.nombre,
            "RUT Emisor": r.emisor.rut,
            "Dirección": r.emisor.direccion,
            "Receptor": r.receptor.nombre,
            "RUT Receptor": r.receptor.rut,
            "Fecha de Emisión": r.documento.fecha,
            "Tipo Doc": r.documento.tipo,
            "Número de Factura": r.documento.id,
            "Neto": r.totales.neto,
            "IVA": r.totales.iva,
            "Monto Total": r.totales.total,
            "Moneda": r.documento.moneda,
            "Medio Pago": r.documento.metodo_pago,
            "Fecha de Extracción": new Date().toLocaleDateString()
        }));

        // Hoja de Detalles (Items)
        const itemsData = [];
        results.forEach(r => {
            if (r.items && r.items.length > 0) {
                r.items.forEach(item => {
                    itemsData.push({
                        "Factura Nº": r.documento.id,
                        "Emisor": r.emisor.nombre,
                        "Descripción": item.descripcion,
                        "Cantidad": item.cantidad,
                        "Precio Unitario": item.precio_unitario,
                        "Subtotal": item.subtotal
                    });
                });
            }
        });

        const wb = XLSX.utils.book_new();
        const wsSummary = XLSX.utils.json_to_sheet(summaryData);
        XLSX.utils.book_append_sheet(wb, wsSummary, "Resumen");

        if (itemsData.length > 0) {
            const wsItems = XLSX.utils.json_to_sheet(itemsData);
            XLSX.utils.book_append_sheet(wb, wsItems, "Detalle Items");
        }

        XLSX.writeFile(wb, `Extraccion_Integral_${new Date().getTime()}.xlsx`);
    };

    return (
        <div className="container">
            <header>
                <h1>Extractor IA de Boletas</h1>
                <p className="subtitle">Extracción integral de datos: Ítems, RUTs, Impuestos y más</p>
            </header>

            <main>
                <div className="glass-panel">
                    <div
                        className={`dropzone ${file ? 'active' : ''}`}
                        onClick={() => document.getElementById('fileInput').click()}
                    >
                        <input
                            type="file"
                            id="fileInput"
                            style={{ display: 'none' }}
                            onChange={handleFileChange}
                            accept=".pdf"
                        />
                        {loading ? (
                            <div className="loading-wrapper">
                                <Zap size={48} className="dropzone-icon" />
                                <p style={{ fontWeight: 600 }}>Procesando con Visión Artificial...</p>
                            </div>
                        ) : (
                            <>
                                <Upload className="dropzone-icon" />
                                {file ? (
                                    <div style={{ textAlign: 'center' }}>
                                        <p style={{ color: 'white', fontWeight: 600 }}>{file.name}</p>
                                        <p style={{ fontSize: '0.85rem', color: '#94a3b8', marginTop: '8px' }}>Listo para procesar</p>
                                    </div>
                                ) : (
                                    <p style={{ color: '#94a3b8' }}>Suelte su Boleta o Factura PDF aquí</p>
                                )}
                            </>
                        )}
                    </div>

                    <div style={{ textAlign: 'center', marginTop: '32px' }}>
                        <button
                            className="btn-primary"
                            onClick={analyzeInvoice}
                            disabled={!file || loading}
                        >
                            {loading ? 'Analizando cada detalle...' : (
                                <>
                                    <Zap size={20} />
                                    Extraer Todo el Contenido
                                </>
                            )}
                        </button>
                    </div>

                    {error && (
                        <div style={{ color: '#ef4444', textAlign: 'center', marginTop: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                            <AlertCircle size={20} />
                            {error}
                        </div>
                    )}
                </div>

                {selectedInvoice && (
                    <section style={{ marginTop: '40px', animation: 'scaleUp 0.5s' }}>
                        <div className="glass-panel" style={{ padding: '30px', border: '1px solid var(--primary)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                                <h3 style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: 0 }}>
                                    <FileText color="var(--primary)" />
                                    Detalle del Documento: {selectedInvoice.documento.id}
                                </h3>
                                <button onClick={() => setSelectedInvoice(null)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>✕ Cerrar Detalle</button>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px', marginBottom: '30px' }}>
                                <div className="info-group">
                                    <h4 style={{ color: 'var(--primary)', marginBottom: '10px', fontSize: '0.9rem', textTransform: 'uppercase' }}>Emisor</h4>
                                    <p><strong>{selectedInvoice.emisor.nombre}</strong></p>
                                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>RUT: {selectedInvoice.emisor.rut}</p>
                                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{selectedInvoice.emisor.direccion}</p>
                                </div>
                                <div className="info-group" style={{ textAlign: 'right' }}>
                                    <h4 style={{ color: 'var(--primary)', marginBottom: '10px', fontSize: '0.9rem', textTransform: 'uppercase' }}>Receptor</h4>
                                    <p><strong>{selectedInvoice.receptor.nombre || 'No especificado'}</strong></p>
                                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{selectedInvoice.receptor.rut}</p>
                                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{selectedInvoice.documento.fecha}</p>
                                </div>
                            </div>

                            <div className="table-container" style={{ marginTop: '20px', background: 'rgba(0,0,0,0.2)' }}>
                                <table style={{ fontSize: '0.9rem' }}>
                                    <thead>
                                        <tr style={{ background: 'rgba(0,0,0,0.3)' }}>
                                            <th>Descripción Item</th>
                                            <th style={{ textAlign: 'center' }}>Cant.</th>
                                            <th style={{ textAlign: 'right' }}>Unitario</th>
                                            <th style={{ textAlign: 'right' }}>Subtotal</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {selectedInvoice.items.map((item, i) => (
                                            <tr key={i}>
                                                <td>{item.descripcion}</td>
                                                <td style={{ textAlign: 'center' }}>{item.cantidad}</td>
                                                <td style={{ textAlign: 'right' }}>${item.precio_unitario?.toLocaleString()}</td>
                                                <td style={{ textAlign: 'right', fontWeight: 600 }}>${item.subtotal?.toLocaleString()}</td>
                                            </tr>
                                        ))}
                                        {selectedInvoice.items.length === 0 && (
                                            <tr><td colSpan="4" style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>No se detectaron ítems individuales</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px', gap: '40px', padding: '10px' }}>
                                <div style={{ textAlign: 'right' }}>
                                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>NETO</p>
                                    <p style={{ fontSize: '1.1rem' }}>${selectedInvoice.totales.neto?.toLocaleString()}</p>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>IVA</p>
                                    <p style={{ fontSize: '1.1rem' }}>${selectedInvoice.totales.iva?.toLocaleString()}</p>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <p style={{ color: 'var(--primary)', fontWeight: 800, fontSize: '0.8rem' }}>TOTAL {selectedInvoice.documento.moneda}</p>
                                    <p style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--success)' }}>${selectedInvoice.totales.total?.toLocaleString()}</p>
                                </div>
                            </div>
                        </div>
                    </section>
                )}

                {results.length > 0 && (
                    <section style={{ marginTop: '64px', animation: 'fadeInDown 0.6s' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                            <h2 className="section-title">
                                <Database size={28} color="var(--primary)" />
                                Historial de Extracciones
                            </h2>
                            <div style={{ display: 'flex', gap: '12px' }}>
                                <button className="btn-secondary" onClick={downloadExcel} style={{
                                    background: 'rgba(34, 197, 94, 0.1)',
                                    color: '#10b981',
                                    border: '1px solid rgba(34, 197, 94, 0.2)',
                                    padding: '10px 20px',
                                    borderRadius: '10px',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    fontWeight: 600
                                }}>
                                    <FileSpreadsheet size={18} />
                                    Excel Detallado
                                </button>
                                <button className="btn-secondary" onClick={downloadCSV} style={{
                                    background: 'rgba(255,255,255,0.05)',
                                    border: '1px solid var(--glass-border)',
                                    color: 'white',
                                    padding: '10px 20px',
                                    borderRadius: '10px',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px'
                                }}>
                                    <FileDown size={18} />
                                    CSV
                                </button>
                            </div>
                        </div>

                        <div className="table-container">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Emisor</th>
                                        <th>Fecha</th>
                                        <th>Nº Doc</th>
                                        <th style={{ textAlign: 'right' }}>Total</th>
                                        <th style={{ textAlign: 'center' }}>Acción</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {results.map((res, index) => (
                                        <tr key={index}>
                                            <td style={{ fontWeight: 500 }}>{res.emisor.nombre}</td>
                                            <td>{res.documento.fecha}</td>
                                            <td><code>{res.documento.id}</code></td>
                                            <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--success)' }}>
                                                ${res.totales.total?.toLocaleString()}
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <button
                                                    onClick={() => setSelectedInvoice(res)}
                                                    style={{ background: 'var(--primary)', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.8rem' }}
                                                >
                                                    Ver Detalles
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                )}

                <section className="seo-section" style={{ marginTop: '100px' }}>
                    <div className="glass-panel" style={{ padding: '60px' }}>
                        <h2 className="section-title">Automatización de Contabilidad con Visión Artificial</h2>
                        <p style={{ color: '#94a3b8', marginBottom: '40px' }}>
                            Nuestro Extractor IA procesa el documento completo. No solo lee el total; analiza cada línea de producto, detecta los RUTs de emisor y receptor, separa el IVA y el neto, y reconoce el método de pago. Es la solución definitiva para pasar facturas a tu software contable o Excel sin errores manuales.
                        </p>

                        <div className="faq-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
                            <div className="faq-card">
                                <h4>Facturación Detallada</h4>
                                <p style={{ fontSize: '0.9rem', color: '#94a3b8' }}>Detectamos cada descripción, cantidad y precio unitario de los productos comprados o servicios prestados.</p>
                            </div>
                            <div className="faq-card">
                                <h4>Cumplimiento Tributario</h4>
                                <p style={{ fontSize: '0.9rem', color: '#94a3b8' }}>Ideal para declaración de IVA mensual al separar netos e impuestos automáticamente.</p>
                            </div>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}

export default App;
