import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics.js";
import { db, firebaseApp } from "./firebase-config.js";
import {
	getAuth,
	GoogleAuthProvider,
	onAuthStateChanged,
	signInWithPopup,
	signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
	addDoc,
	collection,
	deleteDoc,
	deleteField,
	doc,
	getDoc,
	getDocs,
	onSnapshot,
	query,
	runTransaction,
	serverTimestamp,
	setDoc,
	updateDoc,
	increment,
	writeBatch,
	where
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const auth = getAuth(firebaseApp);
const proveedorGoogle = new GoogleAuthProvider();
const CORREOS_ADMIN = new Set([
	"mayracmarin25@gmail.com",
	"riveromaikel65@gmail.com"
]);
const METODO_FIADO = "Fiado / Cuenta por cobrar";
const METODO_POR_PAGAR = "Por pagar";
const METODOS = ["Binance Pay", "Pago Móvil", "Efectivo", "Efectivo Bs", "Efectivo Euro", "Efectivo USDT", METODO_FIADO];
const TOTAL_SELLOS = 4;
const WHATSAPP_NUMBER = "584242079359";
const TEMAS_TARJETA = ["rose-quartz", "champagne-silk", "soft-lavender", "peach-glow", "pearl-nude"];
const METODOS_BS = ["Pago Móvil", "Efectivo Bs"];
const CATEGORIAS = [
	"Manicure",
	"Nivelación",
	"Sistema Softgel",
	"Sistema Acrílico",
	"Láser",
	"Retiro de Sistema",
	"Uña adicional",
	"Manicura",
	"Sistema Jelly",
	"Sistema Dual",
	"Pedicure",
	"Quiropedia",
	"Tratamiento Láser",
	"Insumos/Gastos"
];
const CATEGORIAS_SERVICIO = CATEGORIAS.filter((categoria) => categoria !== "Insumos/Gastos");
const CATEGORIAS_GASTO = [
	"Renta del local",
	"Internet",
	"Servicios (Luz / Agua / Aseo)",
	"Materiales e insumos",
	"Herramientas y equipos",
	"Transporte / Delivery",
	"Otros"
];
const PREFIJOS_INVENTARIO = {
	"Líquido": "LIQ",
	"Polvo": "POL",
	"Gel": "GEL",
	"Insumo": "INS",
	"Herramienta": "HER"
};
const CATEGORIAS_CLIENTA = ["Clienta Antigua", "Clienta Fija", "Clienta Nueva"];
const DIVISAS_TASA = { BCV: "USD", EURO: "EUR", USDT: "USDT" };
const formatoDinero = new Intl.NumberFormat("en-US", {
	style: "currency",
	currency: "USD",
	minimumFractionDigits: 2
});

const app = document.getElementById("admin-main");
const loginButton = document.getElementById("admin-login");
const logoutButton = document.getElementById("admin-logout");
const authStatus = document.getElementById("admin-auth-status");
const form = document.getElementById("form-movimiento");
const citaIngresoSelect = form.elements.citaId;
const fechaResumen = document.getElementById("fecha-resumen");
const tabla = document.getElementById("movimientos-lista");
const historialVacio = document.getElementById("historial-vacio");
const mensaje = document.getElementById("caja-mensaje");
const tasasForm = document.getElementById("tasas-form");
const tasaBcvInput = document.getElementById("tasa-bcv");
const tasaEuroInput = document.getElementById("tasa-euro");
const tasaUsdtInput = document.getElementById("tasa-usdt");
const tasasMensaje = document.getElementById("tasas-mensaje");
const montoUsdCampo = document.getElementById("monto-usd-campo");
const montoBsCampos = document.getElementById("monto-bs-campos");
const montoUsdPreview = document.getElementById("monto-usd-calculado");
const montoBsPreview = document.getElementById("monto-bs-calculado");
const montoUsdDivisaPreview = document.getElementById("monto-usd-divisa-calculado");
const categoriaGastoCampo = document.getElementById("categoria-gasto-campo");
const categoriaServicioCampo = document.getElementById("categoria-servicio-campo");
const cuentaPorPagarCampos = document.getElementById("cuenta-por-pagar-campos");
const acreedorCuentaPagarInput = document.getElementById("acreedor-cuenta-pagar");
const detalleCuentaPagarInput = document.getElementById("detalle-cuenta-pagar");
const marcarFiadoEtiqueta = document.getElementById("marcar-fiado-etiqueta");
const cuentasPorPagarLista = document.getElementById("cuentas-por-pagar-lista");
const cuentasPorPagarVacio = document.getElementById("cuentas-por-pagar-vacio");
const cuentasPorPagarMensaje = document.getElementById("cuentas-por-pagar-mensaje");
const totalCuentasPorPagar = document.getElementById("total-cuentas-por-pagar");
const editarCategoriaServicioCampo = document.getElementById("editar-categoria-servicio-campo");
const formularioEdicion = document.getElementById("editar-movimiento-form");
const filtroTipoMovimiento = document.getElementById("filtro-tipo-movimiento");
const filtroFechaMovimiento = document.getElementById("filtro-fecha-movimiento");
const filtroMesMovimiento = document.getElementById("filtro-mes-movimiento");
const historialContenido = document.getElementById("historial-contenido");
const toggleHistorial = document.getElementById("toggle-historial-movimientos");
const movimientosRef = collection(db, "movimientos");
const inventarioRef = collection(db, "inventario");
const TASAS_STORAGE_KEY = "maynails-tasas-caja";
let movimientos = [];
let movimientosHistoricosCargados = false;
let movimientosHistoricosListos = false;
let movimientosFechaConsultada = "";
let inventario = [];
let cancelarInventario = null;
let fidelidadCargada = false;
let guardandoInventario = false;
let codigoInventarioEditadoManualmente = false;
let historialAbierto = false;
let ultimoCampoMontoEditado = "montoUsd";
let usuarioActual = null;
let cancelarMovimientos = null;
let movimientoEditandoId = null;
let guardandoEdicionMovimiento = false;
let inicioSesionEnCurso = false;
let tasasPorFecha = {};
let modulosCargados = {
	inventario: false,
	estadisticas: false,
	agenda: false,
	club: false,
	catalogo: false,
	fidelidad: false
};

const panelCaja = document.getElementById("panel-caja");
const panelInventario = document.getElementById("panel-inventario");
const panelEstadisticas = document.getElementById("panel-estadisticas");
const panelClub = document.getElementById("panel-club");
const panelAgenda = document.getElementById("panel-agenda");
const panelCatalogo = document.getElementById("panel-catalogo");
const tabCaja = document.getElementById("tab-caja");
const tabInventario = document.getElementById("tab-inventario");
const tabEstadisticas = document.getElementById("tab-estadisticas");
const tabClub = document.getElementById("tab-club");
const tabAgenda = document.getElementById("tab-agenda");
const tabCatalogo = document.getElementById("tab-catalogo");
const citasResumenSelectores = [
	citaIngresoSelect,
	document.getElementById("editar-movimiento-form").elements.citaId
];

const garantiasBuscador = document.getElementById("garantias-buscador");
const garantiasFiltrosBotones = [...document.querySelectorAll("[data-filtro-garantia]")];
const garantiasLista = document.getElementById("garantias-lista");
const garantiasVacio = document.getElementById("garantias-vacio");
const garantiasResumen = document.getElementById("garantias-resumen");
const exportarEstadisticasBtn = document.getElementById("exportar-estadisticas-xlsx");
const estadisticasExportarMensaje = document.getElementById("estadisticas-exportar-mensaje");
let filtroGarantiaEstado = "todas";
const modalEvidenciaAtencion = document.getElementById("modal-evidencia-atencion");
const evidenciaAtencionForm = document.getElementById("evidencia-atencion-form");
const evidenciaCitaResumen = document.getElementById("evidencia-cita-resumen");
const evidenciaDisenoInput = document.getElementById("evidencia-diseno-input");
const evidenciaFotoInput = document.getElementById("evidencia-foto-input");
const evidenciaPreviewWrap = document.getElementById("evidencia-preview-wrap");
const evidenciaPreviewImg = document.getElementById("evidencia-preview-img");
const evidenciaPreviewInfo = document.getElementById("evidencia-preview-info");
const evidenciaQuitarFoto = document.getElementById("evidencia-quitar-foto");
const evidenciaModalMensaje = document.getElementById("evidencia-modal-mensaje");
const evidenciaCancelar = document.getElementById("evidencia-cancelar");
const evidenciaModalCerrar = document.getElementById("evidencia-modal-cerrar");
const evidenciaConfirmar = document.getElementById("evidencia-confirmar");
const modalVisorEvidencia = document.getElementById("modal-visor-evidencia");
const visorEvidenciaTitulo = document.getElementById("visor-evidencia-titulo");
const visorEvidenciaImg = document.getElementById("visor-evidencia-img");
const visorEvidenciaDiseno = document.getElementById("visor-evidencia-diseno");
const visorEvidenciaCerrar = document.getElementById("visor-evidencia-cerrar");

const subtabInventarioRegistro = document.getElementById("subtab-inventario-registro");
const subtabInventarioStock = document.getElementById("subtab-inventario-stock");
const subpanelInventarioRegistro = document.getElementById("subpanel-inventario-registro");
const subpanelInventarioStock = document.getElementById("subpanel-inventario-stock");
const subtabCajaMovimientos = document.getElementById("subtab-caja-movimientos");
const subtabCajaCobrar = document.getElementById("subtab-caja-cobrar");
const subtabCajaPagar = document.getElementById("subtab-caja-pagar");
const subpanelCajaMovimientos = document.getElementById("subpanel-caja-movimientos");
const subpanelCajaCobrar = document.getElementById("subpanel-caja-cobrar");
const subpanelCajaPagar = document.getElementById("subpanel-caja-pagar");

const formInventario = document.getElementById("form-inventario");
const inventarioIdInput = document.getElementById("inventario-id");
const inventarioNombreInput = document.getElementById("inventario-nombre");
const inventarioSugerencias = document.getElementById("inventario-nombre-sugerencias");
const inventarioTipoSelect = document.getElementById("inventario-tipo");
const inventarioCategoriaSelect = document.getElementById("inventario-categoria");
const inventarioAplicacionSelect = document.getElementById("inventario-aplicacion");
const inventarioMarcaInput = document.getElementById("inventario-marca");
const inventarioCodigoInput = document.getElementById("inventario-codigo");
const inventarioCantidadInput = document.getElementById("inventario-cantidad");
const inventarioStockMinimoInput = document.getElementById("inventario-stock-minimo");
const btnRegenerarCodigo = document.getElementById("btn-regenerar-codigo");
const btnGuardarInventario = document.getElementById("btn-guardar-inventario");
const btnLimpiarInventario = document.getElementById("btn-limpiar-inventario");
const inventarioMensaje = document.getElementById("inventario-mensaje");
const inventarioFormTitulo = document.getElementById("inventario-form-titulo");

const buscarStockInput = document.getElementById("buscar-stock");
const filtroInventarioTipo = document.getElementById("filtro-inventario-tipo");
const filtroInventarioCategoria = document.getElementById("filtro-inventario-categoria");
const filtroInventarioStockBajo = document.getElementById("filtro-inventario-stock-bajo");
const inventarioListaTbody = document.getElementById("inventario-lista-tbody");
const inventarioVacio = document.getElementById("inventario-vacio");
const agendaConfigForm = document.getElementById("agenda-config-form");
const agendaBloqueoForm = document.getElementById("agenda-bloqueo-form");
const agendaConfigMensaje = document.getElementById("agenda-config-mensaje");
const agendaBloqueosLista = document.getElementById("agenda-bloqueos-lista");
const agendaCitasLista = document.getElementById("agenda-citas-lista");
const agendaCitasVacio = document.getElementById("agenda-citas-vacio");
const citasAdminMensaje = document.getElementById("citas-admin-mensaje");
const agendaEstadisticasMensaje = document.getElementById("agenda-estadisticas-mensaje");
let cancelarCitas = null;
let cancelarResumenCitas = null;
let cancelarConfigAgenda = null;
let citasAgenda = [];
let citasResumenPendientes = [];
let citasAgendaCargadas = false;
let mensajeCitaPersistente = "";
const clubAdminForm = document.getElementById("club-admin-form");
const clubSugerencias = document.getElementById("club-sugerencias");
const clubAdminMensaje = document.getElementById("club-admin-mensaje");
const clubTelefonoInput = document.getElementById("club-telefono-admin");
const clubNombreInput = document.getElementById("club-nombre-admin");
const clubCategoriaInput = document.getElementById("club-categoria-admin");
const clubNotaInput = document.getElementById("club-nota-admin");
const clubReferidaPorInput = document.getElementById("club-referida-por-admin");
const clubGuardarPerfil = document.getElementById("club-guardar-perfil");
const clubTarjeta = document.getElementById("club-tarjeta-resultado");
const clubClientaNombre = document.getElementById("club-clienta-nombre");
const clubClientaCategoria = document.getElementById("club-clienta-categoria");
const clubClientaNota = document.getElementById("club-clienta-nota");
const clubClientaPin = document.getElementById("club-clienta-pin");
const clubReferidasResumen = document.getElementById("club-referidas-resumen");
const clubReferidasProgreso = document.getElementById("club-referidas-progreso");
const clubReferidosPorcentaje = document.getElementById("club-referidos-porcentaje");
const clubReferidaPor = document.getElementById("club-referida-por");
const clubQrCode = document.getElementById("club-qr-code");
const clubQrDescargar = document.getElementById("club-qr-descargar");
const clubQrMensaje = document.getElementById("club-qr-mensaje");
const clubVisitasResumen = document.getElementById("club-visitas-resumen");
const clubVisitasProgreso = document.getElementById("club-visitas-progreso");
const clubProgresoPista = panelClub.querySelector(".fidelidad-progreso-pista");
const clubSellosGrid = document.getElementById("club-sellos-grid");
const clubPremioEstado = document.getElementById("club-premio-estado");
const clubWhatsApp = document.getElementById("club-enviar-whatsapp");
const clubCopiarNfc = document.getElementById("club-copiar-nfc");
const clubSumarVisita = document.getElementById("club-sumar-visita");
const clubSumarReferida = document.getElementById("club-sumar-referida");
const clubCanjearPremio = document.getElementById("club-canjear-premio");
const clubMostrarCambioPin = document.getElementById("club-mostrar-cambio-pin");
const clubCambioPinForm = document.getElementById("club-cambio-pin-form");
const clubNuevoPinInput = document.getElementById("club-nuevo-pin");
const clubDeudaEstado = document.getElementById("club-deuda-estado");
const clubDeudaResumen = document.getElementById("club-deuda-resumen");
const clubSaldoPendienteInput = document.getElementById("club-saldo-pendiente");
const clubDetalleDeudaInput = document.getElementById("club-detalle-deuda");
const clubFechaDeudaInput = document.getElementById("club-fecha-deuda");
const clubAbonoMontoInput = document.getElementById("club-abono-monto");
const clubAbonoMetodoInput = document.getElementById("club-abono-metodo");
const clubAbonoACajaInput = document.getElementById("club-abono-a-caja");
const clubRegistrarAbonoButton = document.getElementById("club-registrar-abono");
const clientasDeudaLista = document.getElementById("clientas-deuda-lista");
const clientasDeudaVacio = document.getElementById("clientas-deuda-vacio");
const filtroDeudaClientas = document.getElementById("filtro-deuda-clientas");
const irCuentasPorCobrar = document.getElementById("ir-cuentas-por-cobrar");
const irCuentasPorPagar = document.getElementById("ir-cuentas-por-pagar");
const clientaFiadoCampo = document.getElementById("clienta-fiado-campo");
const clientaFiadoSelect = document.getElementById("clienta-fiado");
const marcarFiadoInput = document.getElementById("marcar-fiado");
const clientaFiadoNuevaCampo = document.getElementById("clienta-fiado-nueva-campo");
const clientaFiadoNombreInput = document.getElementById("clienta-fiado-nombre");
const clientaFiadoTelefonoInput = document.getElementById("clienta-fiado-telefono");
const fidelidadRef = collection(db, "fidelidad");
const configRef = collection(db, "config_agenda");
const citasRef = collection(db, "citas");
let clientaClubActual = null;
let clubEnCurso = false;
let clientas = [];
let cancelarFidelidad = null;

// Elementos de contadores rápidos ejecutivos
const rapidoCitasPendientes = document.getElementById("rapido-citas-pendientes");
const rapidoCuentasCobrar = document.getElementById("rapido-cuentas-cobrar");
const rapidoTotalClientas = document.getElementById("rapido-total-clientas");
const rapidoMovimientosHoy = document.getElementById("rapido-movimientos-hoy");

// Elementos de Gráficas y Rendimiento (Chart.js)
const toggleGraficas = document.getElementById("toggle-graficas");
const graficasContenido = document.getElementById("graficas-contenido");
const graficasPeriodo = document.getElementById("graficas-periodo");
const graficaSubBalance = document.getElementById("grafica-sub-balance");
const graficaSubServicios = document.getElementById("grafica-sub-servicios");
const graficaSubMetodos = document.getElementById("grafica-sub-metodos");
let graficasAbiertas = true;
let chartIngresosGastosInstance = null;
let chartServiciosInstance = null;
let chartMetodosPagoInstance = null;

// Elementos de Colapsables (Club MayNails y Agenda)
const toggleClientasListado = document.getElementById("toggle-clientas-listado");
const clientasListadoContenido = document.getElementById("clientas-listado-contenido");
let clientasListadoAbierto = true;

const toggleCitasArchivadas = document.getElementById("toggle-citas-archivadas");
const agendaCitasArchivadasContenido = document.getElementById("agenda-citas-archivadas-contenido");
const agendaCitasArchivadasLista = document.getElementById("agenda-citas-archivadas-lista");
const agendaCitasArchivadasVacio = document.getElementById("agenda-citas-archivadas-vacio");
const contCitasActivas = document.getElementById("cont-citas-activas");
let citasArchivadasAbiertas = false;

const toggleEstadisticasAgenda = document.getElementById("toggle-estadisticas-agenda");
const estadisticasAgendaContenido = document.getElementById("estadisticas-agenda-contenido");
let estadisticasAgendaAbiertas = false;

isSupported()
	.then((soportado) => {
		if (soportado) getAnalytics(firebaseApp);
	})
	.catch((error) => {
		console.warn("Firebase Analytics no está disponible en este navegador.", error);
	});

function fechaLocal() {
	const ahora = new Date();
	const zona = ahora.getTimezoneOffset() * 60000;
	return new Date(ahora.getTime() - zona).toISOString().slice(0, 10);
}

function normalizarDecimal(valor) {
	const numero = Number.parseFloat(String(valor ?? "").replace(/,/g, "."));
	return Number.isFinite(numero) ? numero : NaN;
}

window.normalizarDecimal = normalizarDecimal;

function limitarEntradaDecimal(evento) {
	const campo = evento.currentTarget;
	const valorAnterior = campo.value;
	const cursorAnterior = campo.selectionStart;
	const normalizado = valorAnterior.replace(/,/g, ".");
	const valorLimpio = normalizado
		.replace(/[^\d.]/g, "")
		.split("")
		.filter((caracter, indice, caracteres) => caracter !== "." || indice === caracteres.indexOf("."))
		.join("");
	if (valorLimpio !== valorAnterior) {
		campo.value = valorLimpio;
		if (cursorAnterior !== null) {
			const nuevoCursor = Math.max(0, cursorAnterior + (valorLimpio.length - valorAnterior.length));
			campo.setSelectionRange(nuevoCursor, nuevoCursor);
		}
	}
}

for (const campo of document.querySelectorAll('input[inputmode="decimal"]')) {
	campo.addEventListener("input", limitarEntradaDecimal);
}

function tasasDeFecha(fecha) {
	const tasas = tasasPorFecha[fecha];
	const BCV = normalizarDecimal(tasas?.BCV);
	const EURO = normalizarDecimal(tasas?.EURO);
	const USDT = normalizarDecimal(tasas?.USDT);
	return Number.isFinite(BCV) && BCV > 0
		? {
			BCV,
			EURO: Number.isFinite(EURO) && EURO > 0 ? EURO : BCV,
			USDT: Number.isFinite(USDT) && USDT > 0 ? USDT : BCV
		}
		: null;
}

function cargarTasasGuardadas(fecha) {
	try {
		const guardadas = localStorage.getItem(TASAS_STORAGE_KEY);
		tasasPorFecha = guardadas ? JSON.parse(guardadas) : {};
		if (!tasasPorFecha || typeof tasasPorFecha !== "object" || Array.isArray(tasasPorFecha)) {
			throw new Error("El formato guardado de tasas no es válido.");
		}
		const tasas = tasasDeFecha(fecha);
		tasaBcvInput.value = tasas ? String(tasas.BCV) : "";
		tasaEuroInput.value = tasas ? String(tasas.EURO) : "";
		tasaUsdtInput.value = tasas ? String(tasas.USDT) : "";
		tasasMensaje.textContent = tasas
			? `Tasas guardadas para ${formatearFecha(fecha)}.`
			: `Aún no hay tasas guardadas para ${formatearFecha(fecha)}.`;
		tasasMensaje.classList.remove("es-error");
	} catch (error) {
		console.error("No se pudieron leer las tasas guardadas.", error);
		tasasPorFecha = {};
		tasaBcvInput.value = "";
		tasaEuroInput.value = "";
		tasaUsdtInput.value = "";
		mostrarEstadoTasas("No se pudieron leer las tasas guardadas en este navegador.", true);
	}
	actualizarMontoConvertido();
}

async function cargarTasasFirestore(usuario, fecha) {
	if (!fecha || tasasDeFecha(fecha)) return;
	try {
		const snapshot = await getDoc(doc(db, "tasas_caja", fecha));
		if (!snapshot.exists()) return;
		if (!usuarioActual || usuarioActual.uid !== usuario.uid || form.elements.fecha.value !== fecha) return;
		const datos = snapshot.data();
		const tasaBcv = normalizarDecimal(datos.tasaBcv);
		const euroGuardado = normalizarDecimal(datos.tasaEuro);
		const usdtGuardado = normalizarDecimal(datos.tasaUsdt);
		const tasas = {
			BCV: tasaBcv,
			EURO: Number.isFinite(euroGuardado) && euroGuardado > 0 ? euroGuardado : tasaBcv,
			USDT: Number.isFinite(usdtGuardado) && usdtGuardado > 0 ? usdtGuardado : tasaBcv
		};
		if (!Number.isFinite(tasaBcv) || tasaBcv <= 0 || tasaBcv > 100000000 ||
			!["EURO", "USDT"].every((tipo) =>
				Number.isFinite(tasas[tipo]) && tasas[tipo] > 0 && tasas[tipo] <= 100000000
			)) {
			throw new Error("Firestore contiene una Tasa BCV inválida para esta fecha.");
		}
		tasasPorFecha[fecha] = tasas;
		try {
			localStorage.setItem(TASAS_STORAGE_KEY, JSON.stringify(tasasPorFecha));
		} catch (error) {
			console.warn("No se pudieron guardar localmente las tasas recuperadas de Firestore.", error);
		}
		tasaBcvInput.value = String(tasas.BCV);
		tasaEuroInput.value = String(tasas.EURO);
		tasaUsdtInput.value = String(tasas.USDT);
		mostrarEstadoTasas(`Tasas recuperadas de Firestore para ${formatearFecha(fecha)}.`, false);
		actualizarMontoConvertido();
	} catch (error) {
		console.error("No se pudieron recuperar las tasas desde Firestore.", error);
		if (pedirReconectarFirestore(error)) {
			mostrarEstadoTasas("Firestore pausó la conexión. Recarga el panel para volver a sincronizar las tasas.", true);
			return;
		}
		const code = error?.code ? ` (${error.code})` : "";
		mostrarEstadoTasas(`No se pudieron recuperar las tasas de Firestore${code}; se conserva el almacenamiento local.`, true);
	}
}

function actualizarEstadoTasasEditadas() {
	const fecha = form.elements.fecha.value;
	const tasasGuardadas = tasasDeFecha(fecha);
	if (!tasasGuardadas) {
		mostrarEstadoTasas(`Aún no hay tasas guardadas para ${formatearFecha(fecha)}.`, false);
		return;
	}
	const BCV = normalizarDecimal(tasaBcvInput.value);
	const USDT = normalizarDecimal(tasaUsdtInput.value);
	const EURO = normalizarDecimal(tasaEuroInput.value);
	const cambiaron = BCV !== tasasGuardadas.BCV || EURO !== tasasGuardadas.EURO || USDT !== tasasGuardadas.USDT;
	mostrarEstadoTasas(
		cambiaron
			? "Hay cambios sin guardar. Guarda las tasas del día para usarlas en movimientos."
			: `Tasas guardadas para ${formatearFecha(fecha)}.`,
		false
	);
}

function mostrarEstadoTasas(texto, esError) {
	tasasMensaje.textContent = texto;
	tasasMensaje.classList.toggle("es-error", Boolean(esError));
}

function obtenerTasa(tipoTasa) {
	const campo = { BCV: tasaBcvInput, EURO: tasaEuroInput, USDT: tasaUsdtInput }[tipoTasa];
	if (!campo) return null;
	const tasa = normalizarDecimal(campo.value);
	if (Number.isFinite(tasa) && tasa > 0) return tasa;
	return tipoTasa === "BCV" ? null : obtenerTasa("BCV");
}

function esMetodoEnBolivares(metodo = form.elements.metodo.value) {
	return METODOS_BS.includes(metodo);
}

function actualizarCamposMoneda() {
	const usaBolivares = esMetodoEnBolivares();
	montoUsdCampo.hidden = false;
	montoUsdCampo.querySelector("input").required = true;
	montoBsCampos.hidden = !usaBolivares;
	form.elements.montoBs.required = usaBolivares;
	form.elements.tipoTasa.required = usaBolivares;
	document.getElementById("tipo-tasa-divisa-campo").hidden = usaBolivares;
	document.getElementById("tipo-tasa-divisa-campo").querySelector("select").required = !usaBolivares;
	document.getElementById("monto-divisa-preview").hidden = usaBolivares;
	actualizarEtiquetaDivisa();
	actualizarMontoConvertido();
}

function actualizarTasaSegunMetodo() {
	if (esMetodoEnBolivares()) return;
	const metodo = form.elements.metodo.value;
	const tipoTasa = metodo === "Efectivo Euro" ? "EURO"
		: metodo === "Efectivo USDT" || metodo === "Binance Pay" ? "USDT"
			: "BCV";
	form.elements.tipoTasaDivisa.value = tipoTasa;
}

function actualizarEtiquetaDivisa() {
	const tipoTasa = esMetodoEnBolivares()
		? form.elements.tipoTasa.value
		: form.elements.tipoTasaDivisa.value;
	const divisa = DIVISAS_TASA[tipoTasa] || "USD";
	document.getElementById("monto-usd-etiqueta").textContent = `Monto en ${divisa}`;
}

function actualizarMontoConvertido(origenMonto = "") {
	let montoBs = 0;
	if (esMetodoEnBolivares()) {
		const tipoTasa = form.elements.tipoTasa.value;
		const tasaActiva = obtenerTasa(tipoTasa);
		const origen = origenMonto || ultimoCampoMontoEditado;
		const montoBsEntrada = normalizarDecimal(form.elements.montoBs.value);
		const montoDivisaEntrada = normalizarDecimal(form.elements.montoUsd.value);
		if (tasaActiva && origen === "montoUsd") {
			montoBs = Number.isFinite(montoDivisaEntrada) && montoDivisaEntrada > 0
				? montoDivisaEntrada * tasaActiva
				: 0;
			form.elements.montoBs.value = montoBs > 0 ? String(montoBs) : "";
		} else if (tasaActiva && origen === "montoBs") {
			montoBs = Number.isFinite(montoBsEntrada) && montoBsEntrada > 0 ? montoBsEntrada : 0;
			form.elements.montoUsd.value = montoBs > 0 ? String(montoBs / tasaActiva) : "";
		} else {
			montoBs = Number.isFinite(montoBsEntrada) && montoBsEntrada > 0 ? montoBsEntrada : 0;
			if (tasaActiva && montoBs > 0 && !Number.isFinite(montoDivisaEntrada)) {
				form.elements.montoUsd.value = String(montoBs / tasaActiva);
			}
		}
		const tasaBcv = obtenerTasa("BCV");
		const equivalenteUsd = montoBs > 0 && tasaBcv ? montoBs / tasaBcv : 0;
		montoUsdPreview.value = formatoDinero.format(Number.isFinite(equivalenteUsd) ? equivalenteUsd : 0);
	} else {
		const montoEntrada = normalizarDecimal(form.elements.montoUsd.value);
		const montoDivisa = Number.isFinite(montoEntrada) && montoEntrada > 0 ? montoEntrada : 0;
		const tipoTasa = form.elements.tipoTasaDivisa.value;
		const tasa = obtenerTasa(tipoTasa);
		const tasaBcv = obtenerTasa("BCV");
		const montoBsCalculado = montoDivisa > 0 && tasa ? montoDivisa * tasa : 0;
		montoBs = Number.isFinite(montoBsCalculado) ? montoBsCalculado : 0;
		montoBsPreview.value = formatoBolivares(montoBs);
		const equivalenteUsd = montoBs > 0 && tasaBcv ? montoBs / tasaBcv : 0;
		montoUsdDivisaPreview.value = formatoDinero.format(Number.isFinite(equivalenteUsd) ? equivalenteUsd : 0);
	}
	const tasas = {
		BCV: obtenerTasa("BCV"),
		EURO: obtenerTasa("EURO"),
		USDT: obtenerTasa("USDT")
	};
	const equivalenteBcv = Number.isFinite(tasas.BCV) && tasas.BCV > 0 ? montoBs / tasas.BCV : null;
	const equivalenteEuro = Number.isFinite(tasas.EURO) && tasas.EURO > 0 ? montoBs / tasas.EURO : null;
	const equivalenteUsdt = Number.isFinite(tasas.USDT) && tasas.USDT > 0 ? montoBs / tasas.USDT : null;
	document.getElementById("equivalente-bcv").textContent =
		Number.isFinite(equivalenteBcv) ? formatoDinero.format(equivalenteBcv) : "—";
	document.getElementById("equivalente-euro").textContent = Number.isFinite(equivalenteEuro)
		? new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(equivalenteEuro)
		: "—";
	document.getElementById("equivalente-usdt").textContent =
		Number.isFinite(equivalenteUsdt) ? `${equivalenteUsdt.toFixed(2)} USDT` : "—";
}

function establecerHistorialAbierto(abierto) {
	historialAbierto = Boolean(abierto);
	historialContenido.classList.toggle("is-open", historialAbierto);
	toggleHistorial.setAttribute("aria-expanded", String(historialAbierto));
	toggleHistorial.textContent = historialAbierto
		? "Ocultar historial"
		: `Ver historial de movimientos (${movimientos.length} ${movimientos.length === 1 ? "registro" : "registros"})`;
}

function establecerGraficasAbiertas(abierto) {
	graficasAbiertas = Boolean(abierto);
	if (graficasContenido) {
		graficasContenido.classList.toggle("is-open", graficasAbiertas);
	}
	if (toggleGraficas) {
		toggleGraficas.setAttribute("aria-expanded", String(graficasAbiertas));
		toggleGraficas.textContent = graficasAbiertas ? "Ocultar gráficas" : "Mostrar gráficas y rendimiento";
	}
}

function establecerClientasListadoAbierto(abierto) {
	clientasListadoAbierto = Boolean(abierto);
	if (clientasListadoContenido) {
		clientasListadoContenido.classList.toggle("is-open", clientasListadoAbierto);
	}
	if (toggleClientasListado) {
		toggleClientasListado.setAttribute("aria-expanded", String(clientasListadoAbierto));
		toggleClientasListado.textContent = clientasListadoAbierto
			? "Ocultar listado"
			: `Mostrar listado (${clientas.length})`;
	}
}

function establecerCitasArchivadasAbierto(abierto) {
	citasArchivadasAbiertas = Boolean(abierto);
	if (agendaCitasArchivadasContenido) {
		agendaCitasArchivadasContenido.classList.toggle("is-open", citasArchivadasAbiertas);
	}
	if (toggleCitasArchivadas) {
		const totalArchivadas = citasAgenda.filter((cita) => cita.estado === "cancelada" || cita.estado === "atendida").length;
		toggleCitasArchivadas.setAttribute("aria-expanded", String(citasArchivadasAbiertas));
		toggleCitasArchivadas.textContent = citasArchivadasAbiertas
			? "Ocultar citas anteriores o canceladas"
			: `Ver citas anteriores o canceladas (${totalArchivadas})`;
	}
}

function establecerEstadisticasAgendaAbierto(abierto) {
	estadisticasAgendaAbiertas = Boolean(abierto);
	if (estadisticasAgendaContenido) {
		estadisticasAgendaContenido.classList.toggle("is-open", estadisticasAgendaAbiertas);
	}
	if (toggleEstadisticasAgenda) {
		toggleEstadisticasAgenda.setAttribute("aria-expanded", String(estadisticasAgendaAbiertas));
		toggleEstadisticasAgenda.textContent = estadisticasAgendaAbiertas
			? "Ocultar estadísticas"
			: "Mostrar estadísticas detalladas (4 métricas)";
	}
}

function actualizarContadoresRapidos() {
	if (rapidoCitasPendientes) {
		const citasFuente = citasAgendaCargadas ? citasAgenda : citasResumenPendientes;
		const pendientes = citasFuente.filter((cita) => cita.estado === "solicitada").length;
		rapidoCitasPendientes.textContent = String(pendientes);
	}
	if (rapidoCuentasCobrar) {
		const totalFiado = clientas.reduce((acc, c) => acc + (Number(c.saldoPendienteUsd) || 0), 0);
		rapidoCuentasCobrar.textContent = formatoDinero.format(totalFiado);
	}
	if (rapidoTotalClientas) {
		rapidoTotalClientas.textContent = String(clientas.length);
	}
	if (rapidoMovimientosHoy) {
		const hoy = fechaLocal();
		const hoyCount = movimientos.filter((m) => normalizarFechaMovimiento(m.fecha) === hoy).length;
		rapidoMovimientosHoy.textContent = String(hoyCount);
	}
}

function actualizarGraficas() {
	if (typeof window.Chart === "undefined") {
		console.warn("Chart.js aún no está disponible en la ventana.");
		return;
	}

	const leyendaEnMovil = window.matchMedia("(max-width: 768px)").matches;
	const periodo = graficasPeriodo ? graficasPeriodo.value : "mes";
	const mesActual = fechaLocal().slice(0, 7);

	// Filtrar movimientos según el período seleccionado
	const movimientosFiltrados = periodo === "mes"
		? movimientos.filter((m) => normalizarFechaMovimiento(m.fecha).startsWith(mesActual))
		: [...movimientos];

	// Paleta Lujo y Glamour
	const colores = {
		primario: "#6E212A",
		rosaSuave: "#B76E79",
		rosaPastel: "#D2929A",
		borde: "#E6D3D1",
		oscuro: "#2C2425",
		vinoMedio: "#8B2F3C",
		nudePerla: "#C4A4A4",
		suaveFondo: "#F2E7E6"
	};
	const paletaDona = [
		colores.primario,
		colores.rosaSuave,
		colores.oscuro,
		colores.vinoMedio,
		colores.rosaPastel,
		colores.nudePerla,
		"#9E5762",
		"#4A141A"
	];

	// 1. Gráfica de Ingresos vs. Gastos (USD)
	const canvasIngresosGastos = document.getElementById("chart-ingresos-gastos");
	if (canvasIngresosGastos) {
		let labels = [];
		let datosIngresos = [];
		let datosGastos = [];
		let sumaIngresos = 0;
		let sumaGastos = 0;

		if (periodo === "mes") {
			// Agrupar por días del mes
			const mapaDias = new Map();
			for (const mov of movimientosFiltrados) {
				const fecha = normalizarFechaMovimiento(mov.fecha);
				if (!fecha) continue;
				const dia = fecha.slice(8, 10);
				if (!mapaDias.has(dia)) mapaDias.set(dia, { ingresos: 0, gastos: 0 });
				const item = mapaDias.get(dia);
				const monto = Number(mov.montoUsd || mov.equivalenteUsd || 0);
				if (mov.tipo === "ingreso" && !mov.esFiado && mov.metodo !== METODO_FIADO) {
					item.ingresos += monto;
					sumaIngresos += monto;
				} else if (mov.tipo === "gasto" && !mov.esCuentaPorPagar) {
					item.gastos += monto;
					sumaGastos += monto;
				}
			}
			const diasOrdenados = [...mapaDias.keys()].sort();
			if (diasOrdenados.length === 0) {
				labels = ["Sin datos del mes"];
				datosIngresos = [0];
				datosGastos = [0];
			} else {
				labels = diasOrdenados.map((d) => `Día ${d}`);
				datosIngresos = diasOrdenados.map((d) => Math.round(mapaDias.get(d).ingresos * 100) / 100);
				datosGastos = diasOrdenados.map((d) => Math.round(mapaDias.get(d).gastos * 100) / 100);
			}
		} else {
			// Histórico completo agrupado por mes (YYYY-MM)
			const mapaMeses = new Map();
			for (const mov of movimientosFiltrados) {
				const fecha = normalizarFechaMovimiento(mov.fecha);
				if (!fecha) continue;
				const mes = fecha.slice(0, 7);
				if (!mapaMeses.has(mes)) mapaMeses.set(mes, { ingresos: 0, gastos: 0 });
				const item = mapaMeses.get(mes);
				const monto = Number(mov.montoUsd || mov.equivalenteUsd || 0);
				if (mov.tipo === "ingreso" && !mov.esFiado && mov.metodo !== METODO_FIADO) {
					item.ingresos += monto;
					sumaIngresos += monto;
				} else if (mov.tipo === "gasto" && !mov.esCuentaPorPagar) {
					item.gastos += monto;
					sumaGastos += monto;
				}
			}
			const mesesOrdenados = [...mapaMeses.keys()].sort();
			if (mesesOrdenados.length === 0) {
				labels = ["Sin movimientos"];
				datosIngresos = [0];
				datosGastos = [0];
			} else {
				labels = mesesOrdenados.map((m) => {
					const [y, mNum] = m.split("-");
					const nombres = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
					return `${nombres[Number(mNum) - 1] || mNum} ${y}`;
				});
				datosIngresos = mesesOrdenados.map((m) => Math.round(mapaMeses.get(m).ingresos * 100) / 100);
				datosGastos = mesesOrdenados.map((m) => Math.round(mapaMeses.get(m).gastos * 100) / 100);
			}
		}

		if (graficaSubBalance) {
			const neto = sumaIngresos - sumaGastos;
			const signo = neto >= 0 ? "+" : "";
			graficaSubBalance.textContent = `Neto: ${signo}${formatoDinero.format(neto)}`;
		}

		if (chartIngresosGastosInstance) {
			chartIngresosGastosInstance.destroy();
		}
		chartIngresosGastosInstance = new window.Chart(canvasIngresosGastos, {
			type: "bar",
			data: {
				labels,
				datasets: [
					{
						label: "Ingresos ($)",
						data: datosIngresos,
						backgroundColor: colores.primario,
						borderColor: colores.primario,
						borderRadius: 4,
						maxBarThickness: 32
					},
					{
						label: "Gastos ($)",
						data: datosGastos,
						backgroundColor: colores.rosaSuave,
						borderColor: colores.rosaSuave,
						borderRadius: 4,
						maxBarThickness: 32
					}
				]
			},
			options: {
				responsive: true,
				maintainAspectRatio: false,
				layout: { padding: { left: 8, right: 12, top: 8, bottom: 8 } },
				plugins: {
					legend: {
						position: "top",
						labels: { boxWidth: 12, font: { size: 11, family: "Arial, sans-serif" } }
					},
					tooltip: {
						callbacks: {
							label: (ctx) => ` ${ctx.dataset.label}: ${formatoDinero.format(ctx.raw || 0)}`
						}
					}
				},
				scales: {
					y: {
						beginAtZero: true,
						ticks: {
							callback: (val) => `$${val}`,
							font: { size: 10 }
						},
						grid: { color: "rgba(230, 211, 209, 0.4)" }
					},
					x: {
						ticks: {
							autoSkip: true,
							maxRotation: 0,
							minRotation: 0,
							font: { size: 10 }
						},
						grid: { display: false }
					}
				}
			}
		});
	}

	// 2. Gráfica de Servicios más solicitados / rentables
	const canvasServicios = document.getElementById("chart-servicios");
	if (canvasServicios) {
		const mapaServicios = new Map();
		const ingresosPeriodo = movimientosFiltrados.filter((m) => m.tipo === "ingreso" && !m.esFiado && m.metodo !== METODO_FIADO);

		for (const mov of ingresosPeriodo) {
			const servicios = Array.isArray(mov.servicios) && mov.servicios.length
				? mov.servicios
				: String(mov.categoria || "Otros servicios").split(",").map((servicio) => servicio.trim()).filter(Boolean);
			const monto = Number(mov.montoUsd || mov.equivalenteUsd || 0);
			const montoPorServicio = monto / servicios.length;
			for (const servicio of servicios) {
				mapaServicios.set(servicio, (mapaServicios.get(servicio) || 0) + montoPorServicio);
			}
		}

		// Si hay pocos movimientos de ingresos, complementar con citas atendidas
		if (mapaServicios.size === 0) {
			for (const cita of citasAgenda) {
				for (const serv of (Array.isArray(cita.servicios) ? cita.servicios : [])) {
					mapaServicios.set(serv, (mapaServicios.get(serv) || 0) + 1);
				}
			}
		}

		const serviciosOrdenados = [...mapaServicios.entries()]
			.sort((a, b) => b[1] - a[1]);

		let topServicios = serviciosOrdenados.slice(0, 6);
		const otrosServicios = serviciosOrdenados.slice(6);
		if (otrosServicios.length > 0) {
			const sumaOtros = otrosServicios.reduce((acc, curr) => acc + curr[1], 0);
			topServicios.push(["Otros", sumaOtros]);
		}

		const labelsServicios = topServicios.length > 0 ? topServicios.map((s) => s[0]) : ["Sin registros"];
		const datosServicios = topServicios.length > 0 ? topServicios.map((s) => Math.round(s[1] * 100) / 100) : [0];

		if (graficaSubServicios && topServicios.length > 0) {
			graficaSubServicios.textContent = `${topServicios[0][0]}: ${formatoDinero.format(topServicios[0][1])}`;
		}

		if (chartServiciosInstance) {
			chartServiciosInstance.destroy();
		}
		chartServiciosInstance = new window.Chart(canvasServicios, {
			type: "doughnut",
			data: {
				labels: labelsServicios,
				datasets: [
					{
						data: datosServicios,
						backgroundColor: paletaDona.slice(0, labelsServicios.length),
						borderColor: "#fff",
						borderWidth: 2
					}
				]
			},
			options: {
				responsive: true,
				maintainAspectRatio: false,
				cutout: "62%",
				plugins: {
					legend: {
						position: leyendaEnMovil ? "bottom" : "right",
						labels: { boxWidth: 10, font: { size: leyendaEnMovil ? 11 : 10, family: "Arial, sans-serif" } }
					},
					tooltip: {
						callbacks: {
							label: (ctx) => ` ${ctx.label}: ${formatoDinero.format(ctx.raw || 0)}`
						}
					}
				}
			}
		});
	}

	// 3. Gráfica de Métodos de pago más usados
	const canvasMetodos = document.getElementById("chart-metodos-pago");
	if (canvasMetodos) {
		const mapaMetodos = new Map();
		const ingresosPeriodo = movimientosFiltrados.filter((m) => m.tipo === "ingreso" && !m.esFiado && m.metodo !== METODO_FIADO);

		for (const mov of ingresosPeriodo) {
			const met = mov.metodo || "Otro";
			const monto = Number(mov.montoUsd || mov.equivalenteUsd || 0);
			mapaMetodos.set(met, (mapaMetodos.get(met) || 0) + monto);
		}

		const metodosOrdenados = [...mapaMetodos.entries()].sort((a, b) => b[1] - a[1]);
		const labelsMetodos = metodosOrdenados.length > 0 ? metodosOrdenados.map((m) => m[0]) : ["Sin cobros"];
		const datosMetodos = metodosOrdenados.length > 0 ? metodosOrdenados.map((m) => Math.round(m[1] * 100) / 100) : [0];

		if (graficaSubMetodos && metodosOrdenados.length > 0) {
			graficaSubMetodos.textContent = `Top: ${metodosOrdenados[0][0]}`;
		}

		if (chartMetodosPagoInstance) {
			chartMetodosPagoInstance.destroy();
		}
		chartMetodosPagoInstance = new window.Chart(canvasMetodos, {
			type: "doughnut",
			data: {
				labels: labelsMetodos,
				datasets: [
					{
						data: datosMetodos,
						backgroundColor: paletaDona.slice(0, labelsMetodos.length),
						borderColor: "#fff",
						borderWidth: 2
					}
				]
			},
			options: {
				responsive: true,
				maintainAspectRatio: false,
				cutout: "62%",
				plugins: {
					legend: {
						position: leyendaEnMovil ? "bottom" : "right",
						labels: { boxWidth: 10, font: { size: leyendaEnMovil ? 11 : 10, family: "Arial, sans-serif" } }
					},
					tooltip: {
						callbacks: {
							label: (ctx) => ` ${ctx.label}: ${formatoDinero.format(ctx.raw || 0)}`
						}
					}
				}
			}
		});
	}
}

function mostrarMensaje(texto, esError) {
	mensaje.textContent = texto;
	mensaje.classList.toggle("es-error", Boolean(esError));
}

function crearCelda(texto, clase) {
	const celda = document.createElement("td");
	celda.textContent = texto;
	if (clase) celda.className = clase;
	return celda;
}

function normalizarFechaMovimiento(valor) {
	if (valor && typeof valor.toDate === "function") {
		valor = valor.toDate();
	}
	if (valor instanceof Date && Number.isFinite(valor.getTime())) {
		return [
			String(valor.getFullYear()).padStart(4, "0"),
			String(valor.getMonth() + 1).padStart(2, "0"),
			String(valor.getDate()).padStart(2, "0")
		].join("-");
	}
	if (typeof valor !== "string") return "";
	const fecha = valor.trim();
	const coincidencia = fecha.match(/^(\d{4}-\d{2}-\d{2})(?:$|[T\s])/);
	if (coincidencia) return coincidencia[1];
	const fechaConvertida = new Date(fecha);
	return Number.isFinite(fechaConvertida.getTime())
		? normalizarFechaMovimiento(fechaConvertida)
		: "";
}

function renderizarHistorial() {
	const tipoFiltro = filtroTipoMovimiento.value;
	const fechaFiltro = filtroFechaMovimiento.value;
	const mesFiltro = filtroMesMovimiento.value;
	if (tipoFiltro || fechaFiltro || mesFiltro) establecerHistorialAbierto(true);
	if (historialAbierto && usuarioActual) {
		asegurarMovimientosHistoricos();
		asegurarFidelidad(usuarioActual);
	}
	const filtrados = movimientos.filter((movimiento) =>
		(!tipoFiltro || tipoFiltro === "todos" || movimiento.tipo === tipoFiltro) &&
		(!fechaFiltro || normalizarFechaMovimiento(movimiento.fecha) === fechaFiltro) &&
		(!mesFiltro || normalizarFechaMovimiento(movimiento.fecha).startsWith(mesFiltro))
	);
	const ordenados = [...filtrados].sort((a, b) =>
		normalizarFechaMovimiento(b.fecha).localeCompare(normalizarFechaMovimiento(a.fecha)) ||
		(timestampMs(b.createdAt) - timestampMs(a.createdAt)) ||
		b.id.localeCompare(a.id)
	);
	tabla.replaceChildren();
	historialVacio.hidden = ordenados.length > 0;
	historialVacio.textContent = movimientos.length && !ordenados.length
		? "No hay movimientos que coincidan con los filtros seleccionados."
		: "Todavía no hay movimientos registrados.";

	for (const movimiento of ordenados) {
		const fila = document.createElement("tr");
		const tipoEtiqueta = movimiento.esCuentaPorPagar
			? "Por pagar"
			: movimiento.esFiado
				? "Fiado pendiente"
				: movimiento.tipo === "ingreso"
					? "Ingreso"
					: movimiento.tipo === "gasto"
						? "Gasto"
						: "Movimiento";
		fila.append(
			crearCelda(formatearFecha(normalizarFechaMovimiento(movimiento.fecha)) || "—"),
			crearCelda(tipoEtiqueta, `caja-tipo${["ingreso", "gasto"].includes(movimiento.tipo) ? ` caja-tipo-${movimiento.tipo}` : ""}`),
			crearCelda(movimiento.concepto),
			crearCelda(movimiento.tipo === "gasto" ? movimiento.categoriaGasto || movimiento.categoria : movimiento.categoria),
			crearCelda(movimiento.metodo),
			crearCelda(formatoDinero.format(movimiento.montoUsd), "caja-monto-col"),
			crearCelda(Number.isFinite(movimiento.montoBs) ? formatoBolivares(movimiento.montoBs) : "—", "caja-monto-col"),
			crearCelda(movimiento.tasaUsada && movimiento.tipoTasa
				? `${movimiento.tipoTasa} ${formatoTasa(movimiento.tasaUsada)}`
				: "—", "caja-monto-col")
		);

		const accion = document.createElement("td");
		const botonEditar = document.createElement("button");
		botonEditar.type = "button";
		botonEditar.className = "caja-editar";
		botonEditar.textContent = "Editar";
		botonEditar.setAttribute("aria-label", `Editar movimiento: ${movimiento.concepto}`);
		const estadoVinculoDeuda = estadoVinculoDeudaMovimiento(movimiento);
		const esDeudaVinculada = Boolean(
			movimiento.esFiado ||
			movimiento.esCuentaPorPagar ||
			movimiento.esAbonoCuentaPorPagar ||
			movimiento.esAbonoDeuda ||
			estadoVinculoDeuda !== "ninguno"
		);
		botonEditar.disabled = esDeudaVinculada;
		botonEditar.title = esDeudaVinculada ? "Los movimientos vinculados a deudas no se editan desde el historial." : "";
		if (!esDeudaVinculada) botonEditar.addEventListener("click", () => editarMovimiento(movimiento.id));
		const botonEliminar = document.createElement("button");
		botonEliminar.type = "button";
		botonEliminar.className = "caja-eliminar";
		botonEliminar.textContent = "Eliminar";
		botonEliminar.setAttribute("aria-label", `Eliminar movimiento: ${movimiento.concepto}`);
		const esAbonoHuerfano = estadoVinculoDeuda === "huerfano";
		botonEliminar.disabled = esDeudaVinculada && !esAbonoHuerfano;
		botonEliminar.title = esAbonoHuerfano
			? "Este abono pertenece a una deuda que ya fue eliminada."
			: esDeudaVinculada
				? "No se pueden eliminar movimientos vinculados a deudas desde el historial."
				: "";
		if (!botonEliminar.disabled) {
			botonEliminar.addEventListener("click", () => eliminarMovimiento(movimiento.id, esAbonoHuerfano));
		}
		accion.append(botonEditar, botonEliminar);
		fila.append(accion);
		tabla.append(fila);
	}

	establecerHistorialAbierto(historialAbierto);
}

function estadoVinculoDeudaMovimiento(movimiento) {
	const idsVinculados = [
		movimiento.cuentaPorPagarId,
		movimiento.cuentaId,
		movimiento.deudaId,
		movimiento.clientaDocId,
		movimiento.fidelidadId,
		movimiento.origen
	].filter((id) => typeof id === "string" && id.trim());
	const tieneVinculoDeuda = Boolean(
		movimiento.esAbonoCuentaPorPagar ||
		movimiento.esAbonoDeuda ||
		idsVinculados.length
	);
	if (!tieneVinculoDeuda) return "ninguno";
	if (movimiento.esFiado || movimiento.esCuentaPorPagar) return "asociado";

	const referenciasCuenta = [
		movimiento.cuentaPorPagarId,
		movimiento.cuentaId,
		movimiento.deudaId,
		movimiento.origen
	].filter((id) => typeof id === "string" && id.trim());
	const referenciasClienta = [
		movimiento.clientaDocId,
		movimiento.fidelidadId,
		movimiento.deudaId,
		movimiento.origen
	].filter((id) => typeof id === "string" && id.trim());
	if (!movimientosHistoricosListos || !fidelidadCargada) return "verificando";

	const existeCuenta = referenciasCuenta.some((id) =>
		movimientos.some((item) => item.id === id && item.esCuentaPorPagar)
	);
	const existeClienta = referenciasClienta.some((id) =>
		clientas.some((item) => item.docId === id)
	);
	return existeCuenta || existeClienta ? "asociado" : "huerfano";
}

function formatoBolivares(monto) {
	return `Bs ${new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(monto)}`;
}

function formatoTasa(tasa) {
	return new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 }).format(tasa);
}

function timestampMs(timestamp) {
	return timestamp && typeof timestamp.toMillis === "function" ? timestamp.toMillis() : 0;
}

function actualizarSelectoresCita() {
	const citasPorId = new Map(citasResumenPendientes.map((cita) => [cita.id, cita]));
	for (const cita of citasAgenda) citasPorId.set(cita.id, cita);
	const citasPendientes = [...citasPorId.values()]
		.filter((cita) => ["solicitada", "confirmada"].includes(String(cita.estado || "").toLowerCase()))
		.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora));

	for (const selector of citasResumenSelectores) {
		if (!selector) continue;
		const seleccionActual = selector.value;
		selector.replaceChildren(new Option("Sin cita vinculada", ""));
		for (const cita of citasPendientes) {
			selector.add(new Option(mostrarCitaResumenPendiente(cita), cita.id));
		}
		if (seleccionActual && !citasPendientes.some((cita) => cita.id === seleccionActual)) {
			const citaVinculada = citasPorId.get(seleccionActual);
			selector.add(new Option(
				citaVinculada
					? `${citaVinculada.datos?.titular?.nombre || "Cita"} · ${citaVinculada.fecha} · ${citaVinculada.hora} (no pendiente)`
					: "Cita vinculada (no pendiente)",
				seleccionActual
			));
		}
		selector.value = seleccionActual;
	}
}

function mostrarCitaResumenPendiente(cita) {
	const fechaHora = [cita.fecha, cita.hora].filter(Boolean).join(" · ");
	const servicios = Array.isArray(cita.servicios) ? [...new Set(cita.servicios)].join(", ") : "";
	return [cita.datos?.titular?.nombre, fechaHora, servicios].filter(Boolean).join(" · ") || `Cita ${cita.id}`;
}

function pedirReconectarFirestore(error) {
	const mensaje = error instanceof Error ? error.message : String(error ?? "");
	if (error?.code !== "failed-precondition" && !mensaje.toLowerCase().includes("terminated")) {
		return false;
	}
	const recargar = window.confirm(
		"Firestore pausó esta conexión tras un período de inactividad. La operación no pudo confirmarse. " +
		"¿Deseas recargar el panel y reconectar para verificar el estado antes de volver a intentarlo?"
	);
	if (recargar) window.location.reload();
	return true;
}

function formatearFecha(fecha) {
	const partes = fecha.split("-");
	return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : fecha;
}

function actualizarResumen() {
	const fecha = fechaResumen.value;
	const delDia = movimientos.filter((movimiento) => normalizarFechaMovimiento(movimiento.fecha) === fecha);
	const ingresos = delDia.filter((movimiento) =>
		movimiento.tipo === "ingreso" && !movimiento.esFiado && movimiento.metodo !== METODO_FIADO
	);
	const gastos = delDia.filter((movimiento) => movimiento.tipo === "gasto" && !movimiento.esCuentaPorPagar);
	const totalIngresos = ingresos.reduce((total, movimiento) =>
		total + Number(movimiento.montoUsd || movimiento.equivalenteUsd || 0), 0);
	const totalGastos = gastos.reduce((total, movimiento) =>
		total + Number(movimiento.montoUsd || movimiento.equivalenteUsd || 0), 0);

	document.getElementById("total-ingresos").textContent = formatoDinero.format(totalIngresos);
	document.getElementById("total-gastos").textContent = formatoDinero.format(totalGastos);
	document.getElementById("balance-neto").textContent = formatoDinero.format(totalIngresos - totalGastos);
	document.getElementById("metodo-binance").textContent = formatoDinero.format(sumarMetodo(ingresos, "Binance Pay"));
	document.getElementById("metodo-movil").textContent = formatoDinero.format(sumarMetodo(ingresos, "Pago Móvil"));
	document.getElementById("metodo-efectivo").textContent = formatoDinero.format(
		sumarMetodo(ingresos, "Efectivo") + sumarMetodo(ingresos, "Efectivo Bs")
	);
	document.getElementById("metodo-euro").textContent = formatoDinero.format(sumarMetodo(ingresos, "Efectivo Euro"));
	document.getElementById("metodo-usdt").textContent = formatoDinero.format(sumarMetodo(ingresos, "Efectivo USDT"));
	const totalesGastos = Object.fromEntries(CATEGORIAS_GASTO.map((cat) => [cat, 0]));
	for (const movimiento of gastos) {
		const monto = Number(movimiento.montoUsd || movimiento.equivalenteUsd || 0);
		let cats = [];
		if (Array.isArray(movimiento.categoriasGasto) && movimiento.categoriasGasto.length > 0) {
			cats = movimiento.categoriasGasto;
		} else if (typeof movimiento.categoriaGasto === "string" && movimiento.categoriaGasto.trim()) {
			cats = movimiento.categoriaGasto.split(",").map((s) => s.trim()).filter(Boolean);
		} else {
			cats = ["Otros"];
		}
		const parte = cats.length > 0 ? (monto / cats.length) : monto;
		for (const cat of cats) {
			const catNorm = CATEGORIAS_GASTO.includes(cat) ? cat : "Otros";
			totalesGastos[catNorm] = (totalesGastos[catNorm] || 0) + parte;
		}
	}
	const elGastoRenta = document.getElementById("gasto-renta");
	if (elGastoRenta) elGastoRenta.textContent = formatoDinero.format(totalesGastos["Renta del local"] || 0);
	const elGastoInternet = document.getElementById("gasto-internet");
	if (elGastoInternet) elGastoInternet.textContent = formatoDinero.format(totalesGastos["Internet"] || 0);
	const elGastoServicios = document.getElementById("gasto-servicios");
	if (elGastoServicios) elGastoServicios.textContent = formatoDinero.format(totalesGastos["Servicios (Luz / Agua / Aseo)"] || 0);
	const elGastoMateriales = document.getElementById("gasto-materiales");
	if (elGastoMateriales) elGastoMateriales.textContent = formatoDinero.format(totalesGastos["Materiales e insumos"] || 0);
	const elGastoHerramientas = document.getElementById("gasto-herramientas");
	if (elGastoHerramientas) elGastoHerramientas.textContent = formatoDinero.format(totalesGastos["Herramientas y equipos"] || 0);
	const elGastoTransporte = document.getElementById("gasto-transporte");
	if (elGastoTransporte) elGastoTransporte.textContent = formatoDinero.format(totalesGastos["Transporte / Delivery"] || 0);
	const elGastoOtros = document.getElementById("gasto-otros");
	if (elGastoOtros) elGastoOtros.textContent = formatoDinero.format(totalesGastos["Otros"] || 0);
}

function sumarMetodo(lista, metodo) {
	return lista.reduce((total, movimiento) =>
		total + (movimiento.metodo === metodo
			? Number(movimiento.montoUsd || movimiento.equivalenteUsd || 0)
			: 0), 0
	);
}

function renderizar() {
	actualizarResumen();
	renderizarHistorial();
	renderizarCuentasPorPagar();
	actualizarGraficas();
	actualizarContadoresRapidos();
}

async function eliminarDeudaClienta(clienta, boton) {
	if (!esAdministradora() || boton.disabled) return;
	if (!window.confirm(`¿Eliminar el saldo pendiente de ${clienta.nombre}?`)) return;
	boton.disabled = true;
	try {
		const { abonos, eliminarAbonos } = await elegirTratamientoAbonos("cuentasPorCobrar", clienta.docId);
		await actualizarAbonosVinculados(
			"cuentasPorCobrar",
			clienta.docId,
			abonos,
			eliminarAbonos,
			{
				tipo: "actualizar",
				ref: doc(db, "fidelidad", clienta.docId),
				datos: {
					saldoPendienteUsd: 0,
					detalleDeuda: "",
					fechaDeuda: "",
					actualizadoEn: serverTimestamp()
				}
			}
		);
		clientas = clientas.map((item) => item.docId === clienta.docId
			? { ...item, saldoPendienteUsd: 0, detalleDeuda: "", fechaDeuda: "" }
			: item);
		if (clientaClubActual?.docId === clienta.docId) {
			clientaClubActual = clientas.find((item) => item.docId === clienta.docId);
			actualizarEstadoDeudaFicha(clientaClubActual);
		}
		renderizarClientasDeuda();
		renderizar();
		establecerMensajeClub(
			`Deuda eliminada${abonos.length ? (eliminarAbonos ? " junto con sus abonos." : "; sus abonos quedaron desvinculados.") : "."}`
		);
	} catch (error) {
		console.error("No se pudo eliminar la deuda por cobrar.", error);
		establecerMensajeClub(error instanceof Error ? error.message : "No se pudo eliminar la deuda por cobrar.", true);
		boton.disabled = false;
	}
}

function actualizarTotalCuentasPorPagar() {
	const total = movimientos.reduce((suma, movimiento) => {
		if (!movimiento.esCuentaPorPagar) return suma;
		return suma + Math.max(0, Number(movimiento.saldoPendientePagarUsd) || 0);
	}, 0);
	totalCuentasPorPagar.textContent = formatoDinero.format(total);
}

function mostrarMensajeCuentasPorPagar(texto, esError = false) {
	cuentasPorPagarMensaje.textContent = texto;
	cuentasPorPagarMensaje.classList.toggle("es-error", esError);
}

function crearControlAbonoCuentaPorPagar(cuenta) {
	const formularioAbono = document.createElement("form");
	formularioAbono.className = "caja-pagar-abono";
	const montoLabel = document.createElement("label");
	montoLabel.textContent = "Abono en USD";
	const montoInput = document.createElement("input");
	montoInput.type = "text";
	montoInput.inputMode = "decimal";
	montoInput.placeholder = "0.00";
	montoInput.value = Number(cuenta.saldoPendientePagarUsd).toFixed(2);
	montoInput.required = true;
	montoInput.setAttribute("aria-label", `Monto del abono para la deuda con ${cuenta.acreedor}`);
	montoInput.addEventListener("input", limitarEntradaDecimal);
	montoLabel.append(montoInput);

	const metodoLabel = document.createElement("label");
	metodoLabel.textContent = "Método de pago real";
	const metodoSelect = document.createElement("select");
	for (const metodo of METODOS.filter((item) => item !== METODO_FIADO)) {
		metodoSelect.add(new Option(metodo === "Efectivo" ? "Efectivo (USD)" : metodo, metodo));
	}
	metodoLabel.append(metodoSelect);

	const botonAbonar = document.createElement("button");
	botonAbonar.type = "submit";
	botonAbonar.className = "caja-exportar";
	botonAbonar.textContent = "Registrar abono";
	formularioAbono.append(montoLabel, metodoLabel, botonAbonar);
	formularioAbono.addEventListener("submit", async (evento) => {
		evento.preventDefault();
		if (!usuarioActual || botonAbonar.disabled) return;
		botonAbonar.disabled = true;
		mostrarMensajeCuentasPorPagar("");
		try {
			await registrarAbonoCuentaPorPagar(cuenta, montoInput.value, metodoSelect.value);
			mostrarMensajeCuentasPorPagar(`Abono registrado para ${cuenta.acreedor}. El gasto efectivo quedó incluido en Caja.`);
		} catch (error) {
			console.error("No se pudo registrar el abono de la cuenta por pagar.", error);
			if (pedirReconectarFirestore(error)) {
				mostrarMensajeCuentasPorPagar("La conexión de Firestore se pausó. Recarga el panel o vuelve a intentar el abono.", true);
				botonAbonar.disabled = false;
				return;
			}
			mostrarMensajeCuentasPorPagar(error.message || "No se pudo registrar el abono. Revisa las tasas, conexión y permisos.", true);
			botonAbonar.disabled = false;
		}
	});
	return formularioAbono;
}

function renderizarCuentasPorPagar() {
	actualizarTotalCuentasPorPagar();
	const pendientes = movimientos
		.filter((movimiento) =>
			movimiento.esCuentaPorPagar &&
			Number(movimiento.saldoPendientePagarUsd) > 0
		)
		.sort((a, b) =>
			normalizarFechaMovimiento(a.fecha).localeCompare(normalizarFechaMovimiento(b.fecha)) ||
			timestampMs(a.createdAt) - timestampMs(b.createdAt)
		);
	cuentasPorPagarLista.replaceChildren();
	cuentasPorPagarVacio.hidden = pendientes.length > 0;
	for (const cuenta of pendientes) {
		const tarjeta = document.createElement("article");
		tarjeta.className = "caja-cuenta-pagar-item";
		const cabecera = document.createElement("div");
		cabecera.className = "caja-cuenta-pagar-cabecera";
		const acreedor = document.createElement("h3");
		acreedor.textContent = cuenta.acreedor || "Acreedor sin nombre";
		const estado = document.createElement("span");
		estado.className = "caja-cuenta-pagar-estado";
		estado.textContent = cuenta.estadoDeuda || "pendiente";
		cabecera.append(acreedor, estado);

		const fecha = document.createElement("p");
		fecha.className = "caja-cuenta-pagar-fecha";
		fecha.textContent = `Fecha: ${formatearFecha(normalizarFechaMovimiento(cuenta.fecha)) || "—"}`;
		const detalle = document.createElement("p");
		detalle.className = "caja-cuenta-pagar-detalle";
		detalle.textContent = cuenta.detalleCuentaPagar || cuenta.concepto || "Sin detalle";
		const importes = document.createElement("p");
		importes.className = "caja-cuenta-pagar-importes";
		importes.textContent = `Monto original: ${formatoDinero.format(cuenta.montoUsd)} · Saldo pendiente: ${formatoDinero.format(cuenta.saldoPendientePagarUsd)}`;
		const eliminar = document.createElement("button");
		eliminar.type = "button";
		eliminar.className = "caja-cita-eliminar";
		eliminar.textContent = "Eliminar deuda";
		eliminar.addEventListener("click", () => eliminarCuentaPorPagar(cuenta, eliminar));
		tarjeta.append(cabecera, fecha, detalle, importes, crearControlAbonoCuentaPorPagar(cuenta), eliminar);
		cuentasPorPagarLista.append(tarjeta);
	}
}

async function obtenerAbonosVinculados(tipoDeuda, deudaId) {
	const campos = tipoDeuda === "cuentaPorPagar"
		? ["cuentaPorPagarId", "cuentaId", "deudaId", "origen"]
		: ["clientaDocId", "fidelidadId", "deudaId", "origen"];
	const documentos = new Map();
	for (const campo of campos) {
		const resultado = await getDocs(query(movimientosRef, where(campo, "==", deudaId)));
		for (const documento of resultado.docs) {
			if (documento.id === deudaId) continue;
			const datos = documento.data();
			const esAbono = tipoDeuda === "cuentaPorPagar"
				? datos.esAbonoCuentaPorPagar === true ||
					["cuentaPorPagarId", "cuentaId", "deudaId", "origen"].some((campoVinculo) => datos[campoVinculo] === deudaId)
				: datos.esAbonoDeuda === true ||
					(!datos.esFiado && ["clientaDocId", "fidelidadId", "deudaId", "origen"].some((campoVinculo) => datos[campoVinculo] === deudaId));
			if (esAbono) documentos.set(documento.id, documento);
		}
	}
	return [...documentos.values()];
}

function camposDesvincularAbono(tipoDeuda, datos, deudaId) {
	const referencias = tipoDeuda === "cuentaPorPagar"
		? ["cuentaPorPagarId", "cuentaId", "deudaId", "origen"]
		: ["clientaDocId", "fidelidadId", "deudaId", "origen"];
	const marcadores = tipoDeuda === "cuentaPorPagar"
		? ["esAbonoCuentaPorPagar", "estadoDeuda"]
		: ["esAbonoDeuda"];
	return [
		...referencias.filter((campo) => datos[campo] === deudaId),
		...marcadores.filter((campo) => Object.hasOwn(datos, campo))
	];
}

async function actualizarAbonosVinculados(tipoDeuda, deudaId, abonos, eliminarAbonos, accionDeuda) {
	const tamanoLote = 450;
	for (let inicio = 0; inicio < abonos.length; inicio += tamanoLote) {
		const lote = abonos.slice(inicio, inicio + tamanoLote);
		const batch = writeBatch(db);
		for (const documento of lote) {
			if (eliminarAbonos) {
				batch.delete(documento.ref);
				continue;
			}
			const datos = documento.data();
			const desvincular = Object.fromEntries(
				camposDesvincularAbono(tipoDeuda, datos, deudaId).map((campo) => [campo, deleteField()])
			);
			batch.update(documento.ref, desvincular);
		}
		if (inicio + lote.length === abonos.length && accionDeuda) {
			if (accionDeuda.tipo === "eliminar") batch.delete(accionDeuda.ref);
			else batch.update(accionDeuda.ref, accionDeuda.datos);
		}
		await batch.commit();
	}
	if (!abonos.length && accionDeuda) {
		const batch = writeBatch(db);
		if (accionDeuda.tipo === "eliminar") batch.delete(accionDeuda.ref);
		else batch.update(accionDeuda.ref, accionDeuda.datos);
		await batch.commit();
	}
	const idsAbonos = new Set(abonos.map((documento) => documento.id));
	if (eliminarAbonos) {
		movimientos = movimientos.filter((movimiento) => !idsAbonos.has(movimiento.id));
	} else {
		movimientos = movimientos.map((movimiento) => {
			if (!idsAbonos.has(movimiento.id)) return movimiento;
			const actualizado = { ...movimiento };
			for (const campo of camposDesvincularAbono(tipoDeuda, actualizado, deudaId)) delete actualizado[campo];
			return actualizado;
		});
	}
}

async function elegirTratamientoAbonos(tipoDeuda, deudaId) {
	const abonos = await obtenerAbonosVinculados(tipoDeuda, deudaId);
	if (!abonos.length) return { abonos, eliminarAbonos: false };
	const eliminarAbonos = window.confirm(
		`Esta deuda tiene ${abonos.length} ${abonos.length === 1 ? "abono registrado" : "abonos registrados"} en movimientos.\n\n` +
		"Aceptar: eliminar también esos abonos.\nCancelar: conservarlos y desvincularlos de la deuda."
	);
	return { abonos, eliminarAbonos };
}

async function eliminarCuentaPorPagar(cuenta, boton) {
	if (!esAdministradora() || boton.disabled) return;
	if (!window.confirm(`¿Eliminar la deuda por pagar de ${cuenta.acreedor || "este acreedor"}?`)) return;
	boton.disabled = true;
	try {
		const { abonos, eliminarAbonos } = await elegirTratamientoAbonos("cuentaPorPagar", cuenta.id);
		await actualizarAbonosVinculados(
			"cuentaPorPagar",
			cuenta.id,
			abonos,
			eliminarAbonos,
			{ tipo: "eliminar", ref: doc(db, "movimientos", cuenta.id) }
		);
		movimientos = movimientos.filter((movimiento) => movimiento.id !== cuenta.id);
		renderizar();
		mostrarMensajeCuentasPorPagar(
			`Deuda eliminada${abonos.length ? (eliminarAbonos ? " junto con sus abonos." : "; sus abonos quedaron desvinculados.") : "."}`
		);
	} catch (error) {
		console.error("No se pudo eliminar la deuda por pagar.", error);
		mostrarMensajeCuentasPorPagar(
			error instanceof Error ? error.message : "No se pudo eliminar la deuda por pagar.",
			true
		);
		boton.disabled = false;
	}
}

function importesAbonoCuentaPorPagar(montoEntrada, metodo, fecha) {
	const tasas = tasasDeFecha(fecha);
	if (!tasas) {
		throw new Error(`Guarda las tasas BCV, Euro y USDT de ${formatearFecha(fecha)} antes de registrar el abono.`);
	}
	const montoUsd = normalizarDecimal(montoEntrada);
	if (!Number.isFinite(montoUsd) || montoUsd <= 0 || montoUsd > 1000000) {
		throw new Error("Ingresa un monto de abono válido en USD.");
	}
	const tipoTasa = metodo === "Efectivo Euro" ? "EURO" : metodo === "Efectivo USDT" ? "USDT" : "BCV";
	const montoBs = Math.round((montoUsd * tasas.BCV + Number.EPSILON) * 100) / 100;
	const montoDivisa = tipoTasa === "BCV"
		? montoUsd
		: Math.round((montoBs / tasas[tipoTasa] + Number.EPSILON) * 100) / 100;
	return {
		montoUsd: Math.round((montoUsd + Number.EPSILON) * 100) / 100,
		montoBs,
		montoDivisa,
		divisa: DIVISAS_TASA[tipoTasa],
		tasaUsada: tasas[tipoTasa],
		tipoTasa,
		tasaBcv: tasas.BCV,
		tasaEuro: tasas.EURO,
		tasaUsdt: tasas.USDT
	};
}

async function registrarAbonoCuentaPorPagar(cuenta, montoEntrada, metodo) {
	if (!esAdministradora()) throw new Error("Inicia sesión con una cuenta autorizada antes de registrar un abono.");
	if (!METODOS.includes(metodo) || metodo === METODO_FIADO) {
		throw new Error("Selecciona un método de pago real para el abono.");
	}
	const fecha = fechaLocal();
	const importes = importesAbonoCuentaPorPagar(montoEntrada, metodo, fecha);
	const saldoLocal = Math.round((Number(cuenta.saldoPendientePagarUsd) + Number.EPSILON) * 100) / 100;
	if (importes.montoUsd > saldoLocal) {
		throw new Error(`El abono supera el saldo pendiente de ${formatoDinero.format(saldoLocal)}.`);
	}
	const nuevoMovimientoRef = doc(collection(db, "movimientos"));
	const cuentaRef = doc(db, "movimientos", cuenta.id);
	const categoriasGasto = Array.isArray(cuenta.categoriasGasto)
		? cuenta.categoriasGasto
		: String(cuenta.categoriaGasto || "").split(",").map((categoria) => categoria.trim()).filter(Boolean);

	await runTransaction(db, async (transaccion) => {
		const cuentaSnapshot = await transaccion.get(cuentaRef);
		if (!cuentaSnapshot.exists() || cuentaSnapshot.data().esCuentaPorPagar !== true) {
			throw new Error("No se encontró la cuenta por pagar seleccionada.");
		}
		const saldoActual = Math.round((Number(cuentaSnapshot.data().saldoPendientePagarUsd) + Number.EPSILON) * 100) / 100;
		if (!Number.isFinite(saldoActual) || saldoActual <= 0 || importes.montoUsd > saldoActual) {
			throw new Error("El saldo cambió o el abono supera el saldo pendiente actual. Actualiza la lista e inténtalo de nuevo.");
		}
		const saldoNuevo = Math.round((saldoActual - importes.montoUsd + Number.EPSILON) * 100) / 100;
		transaccion.update(cuentaRef, {
			saldoPendientePagarUsd: saldoNuevo,
			estadoDeuda: saldoNuevo === 0 ? "pagada" : "pendiente",
			actualizadoEn: serverTimestamp()
		});
		transaccion.set(nuevoMovimientoRef, {
			userId: usuarioActual.uid,
			tipo: "gasto",
			concepto: `Abono a cuenta por pagar: ${cuenta.acreedor || "Acreedor"}`,
			categoria: "Insumos/Gastos",
			categoriaGasto: categoriasGasto.join(", ") || "Otros",
			categoriasGasto: categoriasGasto.length ? categoriasGasto : ["Otros"],
			metodo,
			...importes,
			equivalenteUsd: importes.montoUsd,
			fecha,
			createdAt: serverTimestamp(),
			esAbonoCuentaPorPagar: true,
			cuentaPorPagarId: cuenta.id,
			acreedor: cuenta.acreedor || "",
			detalleCuentaPagar: cuenta.detalleCuentaPagar || cuenta.concepto || "",
			estadoDeuda: saldoNuevo === 0 ? "pagada" : "abono parcial"
		});
	});
}

const EXCEL_BORDE_FINO = {
	top: { style: "thin", color: { rgb: "D8C3C6" } },
	bottom: { style: "thin", color: { rgb: "D8C3C6" } },
	left: { style: "thin", color: { rgb: "D8C3C6" } },
	right: { style: "thin", color: { rgb: "D8C3C6" } }
};

const EXCEL_BORDE_TOTAL = {
	top: { style: "medium", color: { rgb: "6E212A" } },
	bottom: { style: "thin", color: { rgb: "6E212A" } },
	left: { style: "thin", color: { rgb: "D8C3C6" } },
	right: { style: "thin", color: { rgb: "D8C3C6" } }
};

const EXCEL_ESTILO_TITULO = {
	font: { name: "Arial", sz: 14, bold: true, color: { rgb: "6E212A" } },
	fill: { fgColor: { rgb: "FAF5F5" } },
	alignment: { horizontal: "left", vertical: "center" }
};

const EXCEL_ESTILO_SECCION = {
	font: { name: "Arial", sz: 11, bold: true, color: { rgb: "6E212A" } },
	fill: { fgColor: { rgb: "F2E7E6" } },
	border: EXCEL_BORDE_FINO,
	alignment: { horizontal: "left", vertical: "center" }
};

const EXCEL_ESTILO_ENCABEZADO = {
	font: { name: "Arial", sz: 10, bold: true, color: { rgb: "FFFFFF" } },
	fill: { fgColor: { rgb: "6E212A" } },
	border: EXCEL_BORDE_FINO,
	alignment: { horizontal: "center", vertical: "center", wrapText: true }
};

const EXCEL_ESTILO_CELDA = {
	font: { name: "Arial", sz: 10, color: { rgb: "2C2425" } },
	border: EXCEL_BORDE_FINO,
	alignment: { vertical: "center", wrapText: true }
};

const EXCEL_ESTILO_CELDA_CEBRA = {
	font: { name: "Arial", sz: 10, color: { rgb: "2C2425" } },
	fill: { fgColor: { rgb: "FDF9F9" } },
	border: EXCEL_BORDE_FINO,
	alignment: { vertical: "center", wrapText: true }
};

const EXCEL_ESTILO_TOTAL = {
	font: { name: "Arial", sz: 10, bold: true, color: { rgb: "2C2425" } },
	fill: { fgColor: { rgb: "F2E7E6" } },
	border: EXCEL_BORDE_TOTAL,
	alignment: { vertical: "center" }
};

function excelCeldaFormula(formula, numFmt = null, estilo = EXCEL_ESTILO_CELDA) {
	return {
		t: "n",
		f: formula,
		...(numFmt ? { z: numFmt } : {}),
		s: estilo
	};
}

function excelAplicarAnchoAutomatico(XLSX, hoja, minAncho = 12, maxAncho = 48) {
	if (!hoja["!ref"]) return;
	const rango = XLSX.utils.decode_range(hoja["!ref"]);
	const anchos = [];
	const merges = Array.isArray(hoja["!merges"]) ? hoja["!merges"] : [];
	const esCeldaMerged = (r, c) => merges.some((m) =>
		r >= m.s.r && r <= m.e.r && c >= m.s.c && c <= m.e.c && (m.e.c > m.s.c)
	);

	for (let c = rango.s.c; c <= rango.e.c; c += 1) {
		let maxLen = minAncho;
		for (let r = rango.s.r; r <= rango.e.r; r += 1) {
			if (esCeldaMerged(r, c)) continue;
			const ref = XLSX.utils.encode_cell({ r, c });
			const celda = hoja[ref];
			if (!celda) continue;
			let texto = "";
			if (celda.f) {
				texto = "$999,999.00";
			} else if (typeof celda.v === "number") {
				texto = celda.z && celda.z.includes("$") ? `$${celda.v.toFixed(2)}` : String(celda.v);
			} else if (celda.v != null) {
				texto = String(celda.v);
			}
			const lineas = texto.split("\n");
			for (const linea of lineas) {
				maxLen = Math.max(maxLen, linea.length + 4);
			}
		}
		anchos.push({ wch: Math.min(maxAncho, maxLen) });
	}
	hoja["!cols"] = anchos;
}

function excelEstilizarTablaDetalle(XLSX, hoja, totalFilas, totalCols, formatosPorColumna = {}, tieneFilaTotales = true) {
	const filasAlturas = [{ hpt: 26 }];
	for (let r = 0; r < totalFilas; r += 1) {
		const esEncabezado = r === 0;
		const esTotal = tieneFilaTotales && r === totalFilas - 1;
		if (r > 0) filasAlturas.push({ hpt: esTotal ? 22 : 20 });
		const estiloBase = esEncabezado
			? EXCEL_ESTILO_ENCABEZADO
			: esTotal
				? EXCEL_ESTILO_TOTAL
				: (r % 2 === 0 ? EXCEL_ESTILO_CELDA_CEBRA : EXCEL_ESTILO_CELDA);

		for (let c = 0; c < totalCols; c += 1) {
			const ref = XLSX.utils.encode_cell({ r, c });
			if (!hoja[ref]) hoja[ref] = { t: "s", v: "" };
			const fmt = !esEncabezado ? formatosPorColumna[c] : null;
			if (fmt && (hoja[ref].t === "n" || hoja[ref].f)) {
				hoja[ref].z = fmt;
			}
			hoja[ref].s = {
				...estiloBase,
				alignment: {
					...estiloBase.alignment,
					horizontal: esEncabezado
						? "center"
						: (fmt ? "right" : "left")
				}
			};
		}
	}
	hoja["!rows"] = filasAlturas;
	excelAplicarAnchoAutomatico(XLSX, hoja);
}

function excelEstilizarRangoResumen(XLSX, hoja, filasConfig, totalCols) {
	const filasAlturas = [];
	for (const [r, tipo, formatos] of filasConfig) {
		filasAlturas[r] = { hpt: tipo === "titulo" ? 28 : tipo === "encabezado" ? 24 : 20 };
		for (let c = 0; c < totalCols; c += 1) {
			const ref = XLSX.utils.encode_cell({ r, c });
			if (!hoja[ref]) hoja[ref] = { t: "s", v: "" };
			const estilo = tipo === "titulo"
				? EXCEL_ESTILO_TITULO
				: tipo === "seccion"
					? EXCEL_ESTILO_SECCION
					: tipo === "encabezado"
						? EXCEL_ESTILO_ENCABEZADO
						: tipo === "total"
							? EXCEL_ESTILO_TOTAL
							: EXCEL_ESTILO_CELDA;
			const fmt = formatos?.[c];
			if (fmt && (hoja[ref].t === "n" || hoja[ref].f)) {
				hoja[ref].z = fmt;
			}
			hoja[ref].s = {
				...estilo,
				alignment: {
					...estilo.alignment,
					horizontal: tipo === "encabezado" ? "center" : (fmt ? "right" : (c > 0 && typeof hoja[ref].v === "number" ? "right" : "left"))
				}
			};
		}
	}
	hoja["!rows"] = filasAlturas;
	excelAplicarAnchoAutomatico(XLSX, hoja, 14, 46);
}

function exportarXlsx() {
	if (!window.XLSX) {
		mostrarMensaje("No se pudo cargar el módulo de exportación Excel. Recarga la página e inténtalo de nuevo.", true);
		return;
	}
	const XLSX = window.XLSX;
	const movimientosOrdenados = [...movimientos].sort((a, b) =>
		normalizarFechaMovimiento(b.fecha).localeCompare(normalizarFechaMovimiento(a.fecha)) ||
		timestampMs(b.createdAt) - timestampMs(a.createdAt)
	);
	const fecha = fechaResumen.value;
	const delDia = movimientos.filter((movimiento) => normalizarFechaMovimiento(movimiento.fecha) === fecha);
	const gastosDelDia = delDia.filter((movimiento) => movimiento.tipo === "gasto" && !movimiento.esCuentaPorPagar);
	const totalesGastos = Object.fromEntries(CATEGORIAS_GASTO.map((categoria) => [categoria, 0]));
	for (const gasto of gastosDelDia) {
		const monto = Number(gasto.montoUsd || gasto.equivalenteUsd || 0);
		let cats = [];
		if (Array.isArray(gasto.categoriasGasto) && gasto.categoriasGasto.length > 0) {
			cats = gasto.categoriasGasto;
		} else if (typeof gasto.categoriaGasto === "string" && gasto.categoriaGasto.trim()) {
			cats = gasto.categoriaGasto.split(",").map((s) => s.trim()).filter(Boolean);
		} else {
			cats = ["Otros"];
		}
		const parte = cats.length > 0 ? (monto / cats.length) : monto;
		for (const cat of cats) {
			const catNorm = CATEGORIAS_GASTO.includes(cat) ? cat : "Otros";
			totalesGastos[catNorm] = (totalesGastos[catNorm] || 0) + parte;
		}
	}
	const ingresosDelDia = delDia.filter((movimiento) =>
		movimiento.tipo === "ingreso" && !movimiento.esFiado && movimiento.metodo !== METODO_FIADO
	);
	const totalIngresosDia = ingresosDelDia.reduce((total, item) => total + Number(item.montoUsd || 0), 0);
	const totalPorCobrar = clientas.reduce((acc, c) => acc + Math.max(0, Number(c.saldoPendienteUsd) || 0), 0);
	const totalPorPagar = movimientos
		.filter((item) => item.esCuentaPorPagar)
		.reduce((total, item) => total + Math.max(0, Number(item.saldoPendientePagarUsd) || 0), 0);

	// Hoja 1: Resumen de caja
	const filaInicioCat = 15; // 0-indexed row 14 => Excel row 15
	const filaFinCat = filaInicioCat + CATEGORIAS_GASTO.length - 1;
	const filaTotalCat = filaFinCat + 1;
	const filaDeudaInicio = filaTotalCat + 3;
	const filaDeudaFin = filaDeudaInicio + 1;

	const aoaResumen = [
		["MayNails Studio · Resumen de Caja", ""],
		["Datos del reporte", ""],
		["Fecha consultada", fecha],
		["Generado el", new Date().toLocaleString("es-VE", { hour12: true })],
		["Movimientos del día", delDia.length],
		[],
		["Indicadores principales", "Monto USD"],
		["Total ingresos del día", totalIngresosDia],
		["Total gastos del día", excelCeldaFormula(`SUM(B${filaInicioCat}:B${filaFinCat})`, '"$"#,##0.00')],
		["Balance neto del día", excelCeldaFormula("B8-B9", '"$"#,##0.00')],
		[],
		["Desglose de gastos por categoría", "Monto USD"],
		...CATEGORIAS_GASTO.map((categoria) => [categoria, totalesGastos[categoria]]),
		["Total gastos por categoría", excelCeldaFormula(`SUM(B${filaInicioCat}:B${filaFinCat})`, '"$"#,##0.00')],
		[],
		["Deudas pendientes", "Saldo USD"],
		["Cuentas por cobrar (Fiado clientas)", totalPorCobrar],
		["Cuentas por pagar (Proveedores / Préstamos)", totalPorPagar],
		["Total deudas pendientes", excelCeldaFormula(`SUM(B${filaDeudaInicio}:B${filaDeudaFin})`, '"$"#,##0.00')]
	];
	// Nota: ajustar índices de fila exactos según el arreglo anterior
	const idxCatInicio = 13; // fila 13 en Excel (índice 12)
	const idxCatFin = idxCatInicio + CATEGORIAS_GASTO.length - 1;
	const idxDeudaInicio = idxCatFin + 4;
	const idxDeudaFin = idxDeudaInicio + 1;
	aoaResumen[8][1] = excelCeldaFormula(`SUM(B${idxCatInicio}:B${idxCatFin})`, '"$"#,##0.00');
	aoaResumen[9][1] = excelCeldaFormula("B8-B9", '"$"#,##0.00');
	aoaResumen[12 + CATEGORIAS_GASTO.length][1] = excelCeldaFormula(`SUM(B${idxCatInicio}:B${idxCatFin})`, '"$"#,##0.00');
	aoaResumen[aoaResumen.length - 1][1] = excelCeldaFormula(`SUM(B${idxDeudaInicio}:B${idxDeudaFin})`, '"$"#,##0.00');

	const hojaResumen = XLSX.utils.aoa_to_sheet(aoaResumen);
	hojaResumen["!merges"] = [
		{ s: { r: 0, c: 0 }, e: { r: 0, c: 1 } },
		{ s: { r: 1, c: 0 }, e: { r: 1, c: 1 } }
	];
	const configResumen = [
		[0, "titulo"],
		[1, "seccion"],
		[2, "dato"],
		[3, "dato"],
		[4, "dato"],
		[6, "encabezado"],
		[7, "dato", { 1: '"$"#,##0.00' }],
		[8, "dato", { 1: '"$"#,##0.00' }],
		[9, "total", { 1: '"$"#,##0.00' }],
		[11, "encabezado"],
		...CATEGORIAS_GASTO.map((_, i) => [12 + i, "dato", { 1: '"$"#,##0.00' }]),
		[12 + CATEGORIAS_GASTO.length, "total", { 1: '"$"#,##0.00' }],
		[14 + CATEGORIAS_GASTO.length, "encabezado"],
		[15 + CATEGORIAS_GASTO.length, "dato", { 1: '"$"#,##0.00' }],
		[16 + CATEGORIAS_GASTO.length, "dato", { 1: '"$"#,##0.00' }],
		[17 + CATEGORIAS_GASTO.length, "total", { 1: '"$"#,##0.00' }]
	];
	excelEstilizarRangoResumen(XLSX, hojaResumen, configResumen, 2);

	// Hoja 2: Movimientos (sin columnas redundantes, con autoFilter y fila de totales SUM)
	const filasDatos = movimientosOrdenados.map((item) => {
		const categoriaMostrar = item.tipo === "gasto"
			? (item.categoriaGasto || (Array.isArray(item.categoriasGasto) ? item.categoriasGasto.join(", ") : item.categoria) || "")
			: (Array.isArray(item.servicios) && item.servicios.length ? item.servicios.join(", ") : (item.categoria || ""));
		const detalleDeuda = [item.estadoDeuda, item.detalleCuentaPagar].filter(Boolean).join(" · ");
		return [
			item.fecha,
			item.esCuentaPorPagar ? "Por pagar" : item.esFiado ? "Fiado pendiente" : item.tipo === "ingreso" ? "Ingreso" : "Egreso / Gasto",
			item.concepto || "",
			categoriaMostrar,
			item.acreedor || "",
			detalleDeuda,
			item.metodo || "",
			Number(item.montoUsd || 0),
			item.esCuentaPorPagar ? Number(item.saldoPendientePagarUsd || 0) : (item.esFiado ? Number(item.montoUsd || 0) : 0),
			Number.isFinite(item.montoDivisa) ? Number(item.montoDivisa) : Number(item.montoUsd || 0),
			item.divisa || "USD",
			Number.isFinite(item.montoBs) ? Number(item.montoBs) : 0,
			Number.isFinite(item.tasaUsada) ? Number(item.tasaUsada) : ""
		];
	});
	const ultimaFilaDatos = 1 + filasDatos.length;
	const filaTotalesMov = [
		"TOTALES",
		"",
		`${filasDatos.length} movimientos`,
		"",
		"",
		"",
		"",
		filasDatos.length ? excelCeldaFormula(`SUM(H2:H${ultimaFilaDatos})`, '"$"#,##0.00') : 0,
		filasDatos.length ? excelCeldaFormula(`SUM(I2:I${ultimaFilaDatos})`, '"$"#,##0.00') : 0,
		filasDatos.length ? excelCeldaFormula(`SUM(J2:J${ultimaFilaDatos})`, "#,##0.00") : 0,
		"",
		filasDatos.length ? excelCeldaFormula(`SUM(L2:L${ultimaFilaDatos})`, "#,##0.00") : 0,
		""
	];
	const filasMovimientos = [
		["Fecha", "Tipo", "Concepto / Clienta", "Categoría / Servicios", "Acreedor", "Estado / Detalle deuda", "Método de pago", "Monto USD", "Saldo pendiente USD", "Monto divisa", "Divisa", "Monto Bs", "Tasa"],
		...filasDatos,
		filaTotalesMov
	];
	const hojaMovimientos = XLSX.utils.aoa_to_sheet(filasMovimientos);
	hojaMovimientos["!autofilter"] = { ref: `A1:M${Math.max(1, ultimaFilaDatos)}` };
	excelEstilizarTablaDetalle(
		XLSX,
		hojaMovimientos,
		filasMovimientos.length,
		13,
		{ 7: '"$"#,##0.00', 8: '"$"#,##0.00', 9: "#,##0.00", 11: "#,##0.00", 12: "#,##0.00" },
		true
	);

	const libro = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(libro, hojaResumen, "Resumen de caja");
	XLSX.utils.book_append_sheet(libro, hojaMovimientos, "Movimientos");
	try {
		XLSX.writeFile(libro, `maynails-caja-${fechaLocal()}.xlsx`);
	} catch (error) {
		console.error("No se pudo generar el archivo Excel.", error);
		mostrarMensaje("No se pudo generar el archivo Excel. Inténtalo de nuevo.", true);
	}
}

function escucharMovimientos(usuario, cargarHistorico = false) {
	if (cancelarMovimientos) cancelarMovimientos();
	movimientos = [];
	movimientosHistoricosCargados = cargarHistorico;
	movimientosHistoricosListos = false;
	movimientosFechaConsultada = cargarHistorico ? "" : fechaResumen.value;
	renderizar();
	mostrarMensaje("Cargando movimientos…", false);

	const consulta = cargarHistorico
		? collection(db, "movimientos")
		: query(collection(db, "movimientos"), where("fecha", "==", movimientosFechaConsultada));
	cancelarMovimientos = onSnapshot(consulta, (snapshot) => {
		if (!usuarioActual || usuarioActual.uid !== usuario.uid) return;
		movimientos = snapshot.docs
			.map((documento) => {
				const datos = documento.data();
				const montoUsd = Number(datos.montoUsd || datos.equivalenteUsd || datos.monto || 0);
				const categoriasGastoArr = Array.isArray(datos.categoriasGasto)
					? datos.categoriasGasto.filter((c) => typeof c === "string" && c.trim())
					: typeof datos.categoriaGasto === "string" && datos.categoriaGasto.trim()
						? datos.categoriaGasto.split(",").map((s) => s.trim()).filter(Boolean)
						: [];
				return {
					...datos,
					id: documento.id,
					fecha: normalizarFechaMovimiento(datos.fecha),
					tipo: typeof datos.tipo === "string" ? datos.tipo : "",
					concepto: typeof datos.concepto === "string" ? datos.concepto : "Sin concepto",
					categoria: typeof datos.categoria === "string" ? datos.categoria : "",
					metodo: typeof datos.metodo === "string" ? datos.metodo : "—",
					montoUsd: Number.isFinite(montoUsd) ? montoUsd : 0,
					montoBs: Number.isFinite(datos.montoBs) ? datos.montoBs : null,
					montoDivisa: Number.isFinite(datos.montoDivisa) ? datos.montoDivisa : null,
					divisa: typeof datos.divisa === "string" ? datos.divisa : null,
					categoriasGasto: categoriasGastoArr,
					categoriaGasto: categoriasGastoArr.join(", "),
					tasaUsada: Number.isFinite(datos.tasaUsada) ? datos.tasaUsada : null,
					tipoTasa: typeof datos.tipoTasa === "string" ? datos.tipoTasa : null,
					esFiado: datos.esFiado === true,
					esCuentaPorPagar: datos.esCuentaPorPagar === true,
					esAbonoCuentaPorPagar: datos.esAbonoCuentaPorPagar === true,
					saldoPendientePagarUsd: Number.isFinite(Number(datos.saldoPendientePagarUsd))
						? Math.max(0, Math.round((Number(datos.saldoPendientePagarUsd) + Number.EPSILON) * 100) / 100)
						: 0,
					acreedor: typeof datos.acreedor === "string" ? datos.acreedor : "",
					detalleCuentaPagar: typeof datos.detalleCuentaPagar === "string" ? datos.detalleCuentaPagar : "",
					estadoDeuda: typeof datos.estadoDeuda === "string" ? datos.estadoDeuda : ""
				};
			})
			.sort((a, b) =>
				normalizarFechaMovimiento(b.fecha).localeCompare(normalizarFechaMovimiento(a.fecha)) ||
				timestampMs(b.createdAt) - timestampMs(a.createdAt) ||
				b.id.localeCompare(a.id)
			);
		movimientosHistoricosListos = cargarHistorico;
		actualizarResumen();
		renderizarHistorial();
		renderizarCuentasPorPagar();
		if (modulosCargados.estadisticas || graficasAbiertas) actualizarGraficas();
		actualizarContadoresRapidos();
		mostrarMensaje("", false);
	}, (error) => {
		console.error("No se pudieron cargar los movimientos de Firestore.", error);
		if (pedirReconectarFirestore(error)) {
			mostrarMensaje("Firestore pausó la conexión. Recarga el panel para volver a conectarte.", true);
			return;
		}
		mostrarMensaje("No se pudieron cargar los movimientos. Revisa las reglas de seguridad de Firestore.", true);
		authStatus.textContent = "No se pudo acceder a los datos de caja.";
	});
}

function asegurarMovimientosHistoricos() {
	if (usuarioActual && !movimientosHistoricosCargados) {
		escucharMovimientos(usuarioActual, true);
	}
}

async function eliminarMovimiento(id, esAbonoHuerfano = false) {
	if (!usuarioActual) return;
	const movimiento = movimientos.find((item) => item.id === id);
	if (!movimiento) return;
	const confirmacion = esAbonoHuerfano
		? `Este abono pertenece a una deuda que ya fue eliminada.\n\n¿Eliminar el movimiento "${movimiento.concepto}"?`
		: `¿Eliminar el movimiento "${movimiento.concepto}"?`;
	if (!window.confirm(confirmacion)) return;

	try {
		await deleteDoc(doc(db, "movimientos", id));
		movimientos = movimientos.filter((item) => item.id !== id);
		renderizar();
		mostrarMensaje("Movimiento eliminado.", false);
	} catch (error) {
		console.error("No se pudo eliminar el movimiento de Firestore.", error);
		if (pedirReconectarFirestore(error)) {
			mostrarMensaje("Firestore pausó la conexión. Recarga el panel para verificar el movimiento antes de repetir la acción.", true);
			return;
		}
		mostrarMensaje("No se pudo eliminar el movimiento. Revisa tu conexión y los permisos de Firestore.", true);
	}
}

function calcularImportes({ metodo, fecha, tipoTasa, montoEntrada, montoBsEntrada, tasaOverride }) {
	const tasasGuardadas = tasasDeFecha(fecha);
	if (!tasasGuardadas) {
		throw new Error(`Guarda las tasas BCV, Euro y USDT de ${formatearFecha(fecha)} antes de registrar o editar el movimiento.`);
	}
	const tasaUsada = Number.isFinite(tasaOverride) && tasaOverride > 0
		? tasaOverride
		: tasasGuardadas[tipoTasa];
	if (!Number.isFinite(tasaUsada) || tasaUsada <= 0 || tasaUsada > 100000000) {
		throw new Error("Selecciona una tasa válida para este movimiento.");
	}
	const usaBolivares = esMetodoEnBolivares(metodo);
	const montoBs = usaBolivares ? normalizarDecimal(montoBsEntrada) : normalizarDecimal(montoEntrada) * tasaUsada;
	const montoDivisa = usaBolivares ? montoBs / tasaUsada : normalizarDecimal(montoEntrada);
	const tasaBcv = tipoTasa === "BCV" ? tasaUsada : tasasGuardadas.BCV;
	const montoUsd = montoBs / tasaBcv;
	if (!Number.isFinite(montoBs) || montoBs <= 0 || montoBs > 100000000000 ||
		!Number.isFinite(montoDivisa) || montoDivisa <= 0 || montoDivisa > 1000000 ||
		!Number.isFinite(montoUsd) || montoUsd <= 0 || montoUsd > 1000000) {
		throw new Error("Ingresa un monto válido dentro de los límites permitidos.");
	}
	return {
		montoBs: Math.round((montoBs + Number.EPSILON) * 100) / 100,
		montoDivisa: Math.round((montoDivisa + Number.EPSILON) * 100) / 100,
		montoUsd: Math.round((montoUsd + Number.EPSILON) * 100) / 100,
		divisa: DIVISAS_TASA[tipoTasa],
		tasaUsada,
		tipoTasa
	};
}

function obtenerCategoriasGastoMarcadas(formulario) {
	const nombreInput = formulario === formularioEdicion ? "editarCategoriasGastoCheck" : "categoriasGastoCheck";
	return [...formulario.querySelectorAll(`input[name="${nombreInput}"]:checked`)]
		.map((cb) => cb.value)
		.filter((val) => CATEGORIAS_GASTO.includes(val));
}

function marcarCategoriasGasto(formulario, valores) {
	const nombreInput = formulario === formularioEdicion ? "editarCategoriasGastoCheck" : "categoriasGastoCheck";
	const lista = Array.isArray(valores)
		? valores
		: typeof valores === "string" && valores.trim()
			? valores.split(",").map((s) => s.trim()).filter(Boolean)
			: [];
	for (const cb of formulario.querySelectorAll(`input[name="${nombreInput}"]`)) {
		cb.checked = lista.includes(cb.value);
	}
}

function obtenerServiciosMovimiento(formulario) {
	const nombreInput = formulario === formularioEdicion ? "editarServiciosCheck" : "serviciosCheck";
	return [...formulario.querySelectorAll(`input[name="${nombreInput}"]:checked`)]
		.map((checkbox) => checkbox.value)
		.filter((servicio) => CATEGORIAS_SERVICIO.includes(servicio));
}

function marcarServiciosMovimiento(formulario, valores) {
	const nombreInput = formulario === formularioEdicion ? "editarServiciosCheck" : "serviciosCheck";
	const servicios = Array.isArray(valores)
		? valores
		: typeof valores === "string" && valores.trim()
			? valores.split(",").map((servicio) => servicio.trim()).filter(Boolean)
			: [];
	for (const checkbox of formulario.querySelectorAll(`input[name="${nombreInput}"]`)) {
		checkbox.checked = servicios.includes(checkbox.value);
	}
	actualizarCategoriaMovimiento(formulario);
}

function actualizarCategoriaMovimiento(formulario) {
	const esGasto = formulario.elements.tipo.value === "gasto";
	const servicios = obtenerServiciosMovimiento(formulario);
	formulario.elements.categoria.value = esGasto ? "Insumos/Gastos" : servicios.join(", ");
}

function mostrarCategoriaGasto(formulario, valores = null) {
	const esGasto = formulario.elements.tipo.value === "gasto";
	const campoServicio = formulario === formularioEdicion ? editarCategoriaServicioCampo : categoriaServicioCampo;
	const campoGasto = formulario === formularioEdicion
		? document.getElementById("editar-categoria-gasto-campo")
		: categoriaGastoCampo;
	campoServicio.hidden = esGasto;
	campoGasto.hidden = !esGasto;
	if (!esGasto) {
		marcarCategoriasGasto(formulario, []);
		if (valores !== null) marcarServiciosMovimiento(formulario, valores);
	} else if (valores !== null) {
		marcarCategoriasGasto(formulario, valores);
		marcarServiciosMovimiento(formulario, []);
	} else {
		marcarServiciosMovimiento(formulario, []);
	}
	actualizarCategoriaMovimiento(formulario);
}

function actualizarCamposEdicion() {
	const usaBolivares = esMetodoEnBolivares(formularioEdicion.elements.metodo.value);
	const montoDivisaCampo = document.getElementById("editar-monto-usd-campo");
	const montoBsGrupo = document.getElementById("editar-monto-bs-campos");
	montoDivisaCampo.hidden = usaBolivares;
	montoDivisaCampo.querySelector("input").required = !usaBolivares;
	montoBsGrupo.hidden = !usaBolivares;
	formularioEdicion.elements.montoBs.required = usaBolivares;
	formularioEdicion.elements.tipoTasa.required = usaBolivares;
	document.getElementById("editar-tipo-tasa-divisa-campo").hidden = usaBolivares;
	formularioEdicion.elements.tipoTasaDivisa.required = !usaBolivares;
}

function actualizarCampoVinculoCita(formulario) {
	const campo = formulario.querySelector(".caja-cita-vinculo");
	const selector = formulario.elements.citaId;
	const esIngreso = formulario.elements.tipo.value === "ingreso";
	if (campo) campo.hidden = !esIngreso;
	if (!esIngreso && selector) selector.value = "";
}

function actualizarTasaEdicionDesdeFecha() {
	const fecha = formularioEdicion.elements.fecha.value;
	const tipoTasa = esMetodoEnBolivares(formularioEdicion.elements.metodo.value)
		? formularioEdicion.elements.tipoTasa.value
		: formularioEdicion.elements.tipoTasaDivisa.value;
	const tasas = tasasDeFecha(fecha);
	formularioEdicion.elements.tasaUsada.value = tasas ? String(tasas[tipoTasa] ?? "") : "";
}

function editarMovimiento(id) {
	if (guardandoEdicionMovimiento) return;
	const movimiento = movimientos.find((item) => item.id === id);
	if (!movimiento) return;
	// Al editar desde el módulo de Estadísticas, cambiar de pestaña a Caja y enfocar el formulario
	seleccionarPestana("caja");
	const tipoNormalizado = String(movimiento.tipo || "").trim().toLowerCase();
	if (!["ingreso", "gasto"].includes(tipoNormalizado)) {
		const texto = "No se puede editar: el tipo de movimiento guardado no es válido.";
		mostrarMensaje(texto, true);
		window.alert(texto);
		return;
	}
	movimientoEditandoId = movimiento.id;
	formularioEdicion.hidden = false;
	formularioEdicion.elements.id.value = movimiento.id;
	formularioEdicion.elements.fecha.value = movimiento.fecha;
	formularioEdicion.elements.tipo.value = tipoNormalizado;
	formularioEdicion.elements.concepto.value = movimiento.concepto;
	formularioEdicion.elements.telefono.value = movimiento.telefono || "";
	const citaIdGuardada = typeof movimiento.citaId === "string" ? movimiento.citaId : "";
	if (citaIdGuardada && ![...formularioEdicion.elements.citaId.options].some((option) => option.value === citaIdGuardada)) {
		formularioEdicion.elements.citaId.add(new Option("Cita vinculada (cargando)", citaIdGuardada));
	}
	formularioEdicion.elements.citaId.value = citaIdGuardada;
	const serviciosIniciales = Array.isArray(movimiento.servicios) && movimiento.servicios.length
		? movimiento.servicios
		: typeof movimiento.categoria === "string" ? movimiento.categoria.split(",").map((servicio) => servicio.trim()) : [];
	formularioEdicion.elements.categoria.value = movimiento.categoria || "Insumos/Gastos";
	formularioEdicion.elements.metodo.value = movimiento.metodo;
	formularioEdicion.elements.montoUsd.value = movimiento.montoDivisa ?? movimiento.montoUsd;
	formularioEdicion.elements.montoBs.value = Number.isFinite(movimiento.montoBs) ? movimiento.montoBs : "";
	formularioEdicion.elements.tipoTasa.value = movimiento.tipoTasa || "BCV";
	formularioEdicion.elements.tipoTasaDivisa.value = movimiento.tipoTasa || "BCV";
	formularioEdicion.elements.tasaUsada.value = Number.isFinite(movimiento.tasaUsada) ? movimiento.tasaUsada : "";
	const catsIniciales = Array.isArray(movimiento.categoriasGasto) && movimiento.categoriasGasto.length > 0
		? movimiento.categoriasGasto
		: movimiento.categoriaGasto;
	mostrarCategoriaGasto(formularioEdicion, tipoNormalizado === "gasto" ? catsIniciales : serviciosIniciales);
	actualizarCamposEdicion();
	actualizarCampoVinculoCita(formularioEdicion);
	window.setTimeout(() => {
		formularioEdicion.scrollIntoView({ behavior: "smooth", block: "center" });
		const primerCampo = formularioEdicion.querySelector("input:not([type='hidden']), select");
		if (primerCampo) primerCampo.focus();
	}, 100);
}

function cancelarEdicion() {
	if (guardandoEdicionMovimiento) return;
	formularioEdicion.reset();
	actualizarCampoVinculoCita(formularioEdicion);
	marcarCategoriasGasto(formularioEdicion, []);
	marcarServiciosMovimiento(formularioEdicion, []);
	formularioEdicion.hidden = true;
	movimientoEditandoId = null;
}

form.elements.tipo.addEventListener("change", () => {
	marcarFiadoInput.checked = false;
	if (form.elements.metodo.value === METODO_FIADO) {
		form.elements.metodo.value = "Pago Móvil";
	}
	mostrarCategoriaGasto(form);
	actualizarCamposFiado();
	actualizarCampoVinculoCita(form);
});
formularioEdicion.elements.tipo.addEventListener("change", () => {
	mostrarCategoriaGasto(formularioEdicion);
	actualizarCampoVinculoCita(formularioEdicion);
});
for (const formularioMovimiento of [form, formularioEdicion]) {
	formularioMovimiento.addEventListener("change", (evento) => {
		if (evento.target.matches("input[name='serviciosCheck'], input[name='editarServiciosCheck']")) {
			actualizarCategoriaMovimiento(formularioMovimiento);
		}
	});
}
formularioEdicion.elements.metodo.addEventListener("change", () => {
	actualizarCamposEdicion();
	actualizarTasaEdicionDesdeFecha();
});
formularioEdicion.elements.fecha.addEventListener("change", actualizarTasaEdicionDesdeFecha);
formularioEdicion.elements.tipoTasa.addEventListener("change", actualizarTasaEdicionDesdeFecha);
formularioEdicion.elements.tipoTasaDivisa.addEventListener("change", () => {
	formularioEdicion.elements.tipoTasa.value = formularioEdicion.elements.tipoTasaDivisa.value;
	actualizarTasaEdicionDesdeFecha();
});

form.addEventListener("submit", async (evento) => {
	evento.preventDefault();
	if (!usuarioActual) {
		const texto = "Inicia sesión con una cuenta autorizada antes de guardar el movimiento.";
		mostrarMensaje(texto, true);
		window.alert(texto);
		return;
	}
	if (!form.reportValidity()) {
		const texto = "Completa los campos obligatorios del movimiento antes de guardarlo.";
		mostrarMensaje(texto, true);
		window.alert(texto);
		return;
	}

	const datos = new FormData(form);
	const tipo = String(datos.get("tipo"));
	const metodoSeleccionado = String(datos.get("metodo"));
	const esCuentaPorPagar = tipo === "gasto" && marcarFiadoInput.checked;
	const esFiado = tipo === "ingreso" && (marcarFiadoInput.checked || metodoSeleccionado === METODO_FIADO);
	const metodoParaCalculo = tipo === "gasto" && esCuentaPorPagar
		? metodoSeleccionado
		: esFiado
			? METODO_FIADO
			: metodoSeleccionado;
	const metodo = esCuentaPorPagar ? METODO_POR_PAGAR : esFiado ? METODO_FIADO : metodoSeleccionado;
	const fecha = String(datos.get("fecha"));
	if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
		const texto = "Selecciona una fecha válida en formato YYYY-MM-DD.";
		mostrarMensaje(texto, true);
		window.alert(texto);
		return;
	}
	const tipoTasa = String(datos.get(esMetodoEnBolivares(metodoParaCalculo) ? "tipoTasa" : "tipoTasaDivisa"));
	const acreedor = esCuentaPorPagar ? acreedorCuentaPagarInput.value.trim() : "";
	const detalleCuentaPagar = esCuentaPorPagar ? detalleCuentaPagarInput.value.trim() : "";
	if (esCuentaPorPagar && !acreedor) {
		const texto = "Escribe el nombre del proveedor o prestamista para registrar la cuenta por pagar.";
		mostrarMensaje(texto, true);
		window.alert(texto);
		acreedorCuentaPagarInput.focus();
		return;
	}
	let clientaFiado = null;
	let clientaFiadoNueva = false;
	if (esFiado && tipo !== "ingreso") {
		const texto = "El método Fiado / Cuenta por cobrar solo se puede registrar como ingreso.";
		mostrarMensaje(texto, true);
		window.alert(texto);
		return;
	}
	if (esFiado && clientaFiadoSelect.value === "__nueva__") {
		const nombre = clientaFiadoNombreInput.value.trim();
		const telefonoCrudo = clientaFiadoTelefonoInput.value.trim();
		const telefono = normalizarTelefonoVE(telefonoCrudo);
		if (!nombre || (telefonoCrudo && !telefono)) {
			const texto = "Escribe el nombre de la nueva clienta y, si agregas un teléfono, verifica que sea válido.";
			mostrarMensaje(texto, true);
			window.alert(texto);
			return;
		}
		const coincidencias = telefono
			? clientas.filter((clienta) => normalizarTelefonoVE(clienta.telefonoNormalizado || clienta.telefono) === telefono)
			: [];
		if (coincidencias.length > 1) {
			const texto = "Hay varias fichas con ese teléfono. Selecciona la ficha correcta en la lista.";
			mostrarMensaje(texto, true);
			window.alert(texto);
			return;
		}
		if (coincidencias.length === 1) {
			clientaFiado = coincidencias[0];
		} else {
			const pin = generarPin();
			const docId = telefono ? `${telefono}_${pin}` : `no-tel-${Date.now()}-${crypto.randomUUID()}`;
			clientaFiado = {
				docId,
				nombre,
				telefono,
				...(telefono ? { telefonoNormalizado: telefono } : {}),
				pin,
				saldoPendienteUsd: 0,
				detalleDeuda: "",
				fechaDeuda: ""
			};
			clientaFiadoNueva = true;
		}
	} else if (esFiado) {
		clientaFiado = clientas.find((clienta) => clienta.docId === clientaFiadoSelect.value);
	}
	if (esFiado && !clientaFiado) {
		const texto = "Selecciona una clienta registrada o registra una nueva para asociar el fiado.";
		mostrarMensaje(texto, true);
		window.alert(texto);
		return;
	}
	let importes;
	try {
		importes = calcularImportes({
			metodo: metodoParaCalculo,
			fecha,
			tipoTasa,
			montoEntrada: normalizarDecimal(datos.get("montoUsd")),
			montoBsEntrada: datos.get("montoBs")
		});
	} catch (error) {
		mostrarMensaje(error.message || "No se pudieron validar los importes del movimiento.", true);
		window.alert(`No se pudo validar el movimiento: ${error.message || String(error)}`);
		return;
	}
	const categoriasGastoSeleccionadas = tipo === "gasto" ? obtenerCategoriasGastoMarcadas(form) : [];
	const serviciosSeleccionados = tipo === "ingreso" ? obtenerServiciosMovimiento(form) : [];
	if (tipo === "gasto" && categoriasGastoSeleccionadas.length === 0) {
		const texto = "Marca al menos una categoría de gasto con chulito.";
		mostrarMensaje(texto, true);
		window.alert(texto);
		return;
	}
	if (tipo === "ingreso" && serviciosSeleccionados.length === 0) {
		const texto = "Marca al menos un servicio realizado.";
		mostrarMensaje(texto, true);
		window.alert(texto);
		return;
	}
	const categoriaGasto = categoriasGastoSeleccionadas.join(", ");
	const categoria = tipo === "gasto" ? "Insumos/Gastos" : serviciosSeleccionados.join(", ");

	const concepto = String(datos.get("concepto")).trim();
	const telefonoMovimiento = String(datos.get("telefono") || "").trim();
	const citaIdMovimiento = tipo === "ingreso" ? String(datos.get("citaId") || "").trim() : "";
	if (!concepto) {
		const texto = "Escribe un concepto o nombre de clienta.";
		mostrarMensaje(texto, true);
		window.alert(texto);
		return;
	}
	if (citaIdMovimiento && (esFiado || esCuentaPorPagar)) {
		const texto = "Una cita solo puede vincularse a un ingreso recibido, no a un fiado o una cuenta por pagar.";
		mostrarMensaje(texto, true);
		window.alert(texto);
		return;
	}
	const tasaBcvActual = obtenerTasa("BCV");
	if (!Number.isFinite(tasaBcvActual) || tasaBcvActual <= 0) {
		const texto = "Guarda primero la Tasa BCV del día antes de registrar un movimiento.";
		mostrarMensaje(texto, true);
		window.alert(texto);
		return;
	}
	const tasas = {
		tasaBcv: tasaBcvActual,
		tasaEuro: obtenerTasa("EURO") || tasaBcvActual,
		tasaUsdt: obtenerTasa("USDT") || tasaBcvActual
	};
	if (![importes.montoBs, importes.montoUsd, importes.montoDivisa, importes.tasaUsada].every(Number.isFinite)) {
		const texto = "No se pudo preparar el movimiento: revisa el monto ingresado; debe ser un valor numérico válido.";
		mostrarMensaje(texto, true);
		window.alert(texto);
		return;
	}
	const movimiento = {
		userId: usuarioActual.uid,
		tipo,
		concepto,
		categoria,
		servicios: serviciosSeleccionados,
		categoriaGasto,
		categoriasGasto: categoriasGastoSeleccionadas,
		metodo,
		...importes,
		...tasas,
		equivalenteUsd: importes.montoUsd,
		fecha,
		createdAt: serverTimestamp(),
		...(telefonoMovimiento ? { telefono: telefonoMovimiento } : {}),
		...(citaIdMovimiento ? { citaId: citaIdMovimiento } : {}),
		...(esFiado && clientaFiado ? {
			esFiado: true,
			clientaDocId: clientaFiado.docId
		} : {}),
		...(esCuentaPorPagar ? {
			esCuentaPorPagar: true,
			acreedor,
			detalleCuentaPagar,
			saldoPendientePagarUsd: importes.montoUsd,
			estadoDeuda: "pendiente"
		} : {})
	};

	try {
		if (clientaFiado) {
			const saldoActual = Number.isFinite(clientaFiado.saldoPendienteUsd) ? clientaFiado.saldoPendienteUsd : 0;
			const batch = writeBatch(db);
			const movimientoRef = doc(collection(db, "movimientos"));
			batch.set(movimientoRef, movimiento);
			const datosDeuda = {
				saldoPendienteUsd: increment(importes.montoUsd),
				detalleDeuda: [clientaFiado.detalleDeuda, concepto].filter(Boolean).join("; ").slice(0, 500),
				fechaDeuda: fecha,
				actualizadoEn: serverTimestamp()
			};
			const fichaRef = doc(db, "fidelidad", clientaFiado.docId);
			if (clientaFiadoNueva) {
				batch.set(fichaRef, {
					nombre: clientaFiado.nombre,
					telefono: clientaFiado.telefono || "",
					...(clientaFiado.telefono ? { telefonoNormalizado: clientaFiado.telefono } : { sinTelefono: true }),
					pin: clientaFiado.pin,
					categoriaClienta: "Clienta Nueva",
					notaTarifa: "",
					referidosCiclo: 0,
					creadoEn: serverTimestamp(),
					...datosDeuda
				});
			} else {
				batch.update(fichaRef, datosDeuda);
			}
			await batch.commit();
			if (clientaFiadoNueva) clientas.push(clientaFiado);
			clientaFiado.saldoPendienteUsd = Math.round((saldoActual + importes.montoUsd + Number.EPSILON) * 100) / 100;
			clientaFiado.detalleDeuda = [clientaFiado.detalleDeuda, concepto].filter(Boolean).join("; ").slice(0, 500);
			clientaFiado.fechaDeuda = fecha;
			renderizarClientasDeuda();
			actualizarTotalCuentasPorCobrar();
			mostrarMensaje("✅ Fiado registrado y agregado a la cuenta por cobrar; no se sumó a caja.", false);
		} else if (esCuentaPorPagar) {
			await addDoc(collection(db, "movimientos"), movimiento);
			mostrarMensaje("✅ Cuenta por pagar registrada. El saldo no se descontó de caja; registra un abono cuando realices el pago.", false);
		} else if (citaIdMovimiento) {
			const datosCitaSnapshot = await getDoc(doc(db, "citas_datos", citaIdMovimiento));
			if (!datosCitaSnapshot.exists()) {
				throw new Error("No se encontraron los datos privados de la cita seleccionada.");
			}
			const cita = citasAgenda.find((item) => item.id === citaIdMovimiento) ||
				citasResumenPendientes.find((item) => item.id === citaIdMovimiento) || {};
			await cambiarEstadoCita({
				...cita,
				id: citaIdMovimiento,
				datos: datosCitaSnapshot.data()
			}, "atendida", null, { datos: movimiento });
			actualizarCitaLocalAtendida(citaIdMovimiento);
			mostrarMensaje("✅ Ingreso registrado y cita marcada como atendida.", false);
		} else {
			await addDoc(collection(db, "movimientos"), movimiento);
			mostrarMensaje("✅ Movimiento registrado correctamente", false);
		}
		form.reset();
		form.elements.fecha.value = fechaLocal();
		form.elements.tipo.value = "ingreso";
		actualizarCampoVinculoCita(form);
		marcarFiadoInput.checked = false;
		clientaFiadoSelect.value = "";
		clientaFiadoNombreInput.value = "";
		clientaFiadoTelefonoInput.value = "";
		acreedorCuentaPagarInput.value = "";
		detalleCuentaPagarInput.value = "";
		actualizarCamposFiado();
		mostrarCategoriaGasto(form);
		actualizarTasaSegunMetodo();
		cargarTasasGuardadas(form.elements.fecha.value);
		actualizarMontoConvertido();
	} catch (error) {
		console.error("No se pudo guardar el movimiento en Firestore.", error);
		if (pedirReconectarFirestore(error)) {
			mostrarMensaje("Firestore pausó la conexión. Recarga el panel para verificar si el movimiento se guardó antes de intentarlo otra vez.", true);
			return;
		}
		const code = error?.code || "sin código";
		const detail = error?.message || String(error);
		mostrarMensaje(`Error de Firebase: ${code} - ${detail}`, true);
		window.alert(`Error de Firebase: ${code} - ${detail}`);
	}
});

formularioEdicion.addEventListener("submit", async (evento) => {
	evento.preventDefault();
	if (!esAdministradora()) {
		window.alert("Inicia sesión con una cuenta autorizada antes de guardar los cambios.");
		return;
	}
	if (!formularioEdicion.reportValidity()) {
		window.alert("Completa los campos obligatorios de la edición antes de guardar.");
		return;
	}
	const datos = new FormData(formularioEdicion);
	const id = movimientoEditandoId;
	if (!id) {
		mostrarMensaje("No hay un movimiento seleccionado para editar. Vuelve a abrir la edición.", true);
		window.alert("No hay un movimiento seleccionado para editar. Vuelve a abrir la edición.");
		return;
	}
	const metodo = String(formularioEdicion.elements.metodo.value).trim();
	const tipoTasa = String(datos.get(esMetodoEnBolivares(metodo) ? "tipoTasa" : "tipoTasaDivisa"));
	const tipo = String(formularioEdicion.elements.tipo.value || "").trim().toLowerCase();
	const fecha = String(formularioEdicion.elements.fecha.value || "").trim();
	const concepto = String(formularioEdicion.elements.concepto.value || "").trim();
	const telefonoMovimiento = String(formularioEdicion.elements.telefono.value || "").trim();
	const citaIdMovimiento = tipo === "ingreso" ? String(formularioEdicion.elements.citaId.value || "").trim() : "";
	const serviciosSeleccionados = tipo === "ingreso" ? obtenerServiciosMovimiento(formularioEdicion) : [];
	const categoria = tipo === "ingreso"
		? serviciosSeleccionados.join(", ")
		: String(formularioEdicion.elements.categoria.value || "").trim();
	const categoriasGastoSeleccionadas = tipo === "gasto" ? obtenerCategoriasGastoMarcadas(formularioEdicion) : [];
	if (!["ingreso", "gasto"].includes(tipo) || !fecha || !concepto ||
		(tipo === "ingreso" && (serviciosSeleccionados.length === 0 || serviciosSeleccionados.some((servicio) => !CATEGORIAS_SERVICIO.includes(servicio)))) ||
		(tipo === "gasto" && (!CATEGORIAS.includes(categoria) || categoriasGastoSeleccionadas.length === 0))) {
		const texto = tipo === "gasto" && categoriasGastoSeleccionadas.length === 0
			? "Marca al menos una categoría de gasto con chulito."
			: tipo === "ingreso" && serviciosSeleccionados.length === 0
				? "Marca al menos un servicio realizado."
				: "Revisa el tipo, la fecha, el concepto y las categorías del movimiento.";
		mostrarMensaje(texto, true);
		window.alert(texto);
		return;
	}
	const categoriaGasto = categoriasGastoSeleccionadas.join(", ");
	const tasasGuardadas = tasasDeFecha(fecha);
	if (!tasasGuardadas) {
		const texto = `No hay una Tasa BCV válida guardada para ${formatearFecha(fecha)}.`;
		mostrarMensaje(texto, true);
		window.alert(texto);
		return;
	}
	const tasaIngresada = normalizarDecimal(formularioEdicion.elements.tasaUsada.value);
	const tasaRespaldo = tasasGuardadas[tipoTasa] || tasasGuardadas.BCV;
	let importes;
	try {
		importes = calcularImportes({
			metodo,
			fecha,
			tipoTasa,
			montoEntrada: formularioEdicion.elements.montoUsd.value,
			montoBsEntrada: formularioEdicion.elements.montoBs.value,
			tasaOverride: Number.isFinite(tasaIngresada) && tasaIngresada > 0
				? tasaIngresada
				: tasaRespaldo
		});
	} catch (error) {
		const texto = error instanceof Error ? error.message : String(error);
		mostrarMensaje(texto, true);
		window.alert(texto);
		return;
	}
	const botonGuardar = formularioEdicion.querySelector("button[type='submit']");
	const botonCancelar = document.getElementById("cancelar-edicion-movimiento");
	guardandoEdicionMovimiento = true;
	botonGuardar.disabled = true;
	botonCancelar.disabled = true;
	try {
		const payload = {
			fecha,
			tipo,
			concepto,
			telefono: telefonoMovimiento || deleteField(),
			citaId: citaIdMovimiento || deleteField(),
			categoria,
			servicios: serviciosSeleccionados,
			categoriaGasto,
			categoriasGasto: categoriasGastoSeleccionadas,
			metodo,
			...importes,
			tasaBcv: tasasGuardadas.BCV,
			tasaEuro: tasasGuardadas.EURO,
			tasaUsdt: tasasGuardadas.USDT,
			equivalenteUsd: importes.montoUsd,
			updatedAt: serverTimestamp()
		};
		const movimientoRef = doc(db, "movimientos", id);
		if (citaIdMovimiento && movimiento.citaId !== citaIdMovimiento) {
			const datosCitaSnapshot = await getDoc(doc(db, "citas_datos", citaIdMovimiento));
			if (!datosCitaSnapshot.exists()) {
				throw new Error("No se encontraron los datos privados de la cita seleccionada.");
			}
			const cita = citasAgenda.find((item) => item.id === citaIdMovimiento) ||
				citasResumenPendientes.find((item) => item.id === citaIdMovimiento) || {};
			await cambiarEstadoCita({
				...cita,
				id: citaIdMovimiento,
				datos: datosCitaSnapshot.data()
			}, "atendida", null, { id, datos: payload });
			actualizarCitaLocalAtendida(citaIdMovimiento);
		} else {
			await updateDoc(movimientoRef, payload);
		}
		movimientos = movimientos.map((movimiento) =>
			movimiento.id === id
				? {
					...movimiento,
					...payload,
					telefono: telefonoMovimiento,
					citaId: citaIdMovimiento,
					updatedAt: new Date(),
					createdAt: movimiento.createdAt
				}
				: movimiento
		);
		guardandoEdicionMovimiento = false;
		botonCancelar.disabled = false;
		cancelarEdicion();
		actualizarResumen();
		renderizarHistorial();
		mostrarMensaje("Movimiento actualizado correctamente.", false);
	} catch (error) {
		console.error("No se pudo actualizar el movimiento de Firestore.", error);
		if (pedirReconectarFirestore(error)) {
			mostrarMensaje("Firestore pausó la conexión. Recarga el panel para verificar si los cambios se guardaron antes de volver a intentarlo.", true);
			return;
		}
		const code = error?.code || "sin código";
		const detail = error?.message || String(error);
		mostrarMensaje(`Error de Firebase: ${code} - ${detail}`, true);
		window.alert(`Error de Firebase: ${code} - ${detail}`);
	} finally {
		guardandoEdicionMovimiento = false;
		botonCancelar.disabled = false;
		botonGuardar.disabled = false;
	}
});

form.elements.fecha.value = fechaLocal();
fechaResumen.value = fechaLocal();
filtroTipoMovimiento.value = "";
filtroFechaMovimiento.value = "";
filtroMesMovimiento.value = "";
cargarTasasGuardadas(form.elements.fecha.value);
actualizarTasaSegunMetodo();
actualizarCamposMoneda();
mostrarCategoriaGasto(form);
actualizarCamposFiado();
mostrarCategoriaGasto(formularioEdicion);
actualizarCampoVinculoCita(form);
actualizarCampoVinculoCita(formularioEdicion);
form.elements.metodo.addEventListener("change", () => {
	if (form.elements.metodo.value === METODO_FIADO) {
		form.elements.tipo.value = "ingreso";
		marcarFiadoInput.checked = true;
		mostrarCategoriaGasto(form);
	} else if (form.elements.tipo.value === "ingreso") {
		marcarFiadoInput.checked = false;
	}
	actualizarTasaSegunMetodo();
	actualizarCamposMoneda();
	actualizarCamposFiado();
});
marcarFiadoInput.addEventListener("change", () => {
	if (marcarFiadoInput.checked && form.elements.tipo.value === "ingreso") {
		form.elements.metodo.value = METODO_FIADO;
	} else if (!marcarFiadoInput.checked &&
		form.elements.tipo.value === "ingreso" &&
		form.elements.metodo.value === METODO_FIADO) {
		form.elements.metodo.value = "Efectivo";
	}
	actualizarTasaSegunMetodo();
	actualizarCamposMoneda();
	actualizarCamposFiado();
});
clientaFiadoSelect.addEventListener("change", actualizarCamposFiado);
form.elements.montoUsd.addEventListener("input", () => {
	ultimoCampoMontoEditado = "montoUsd";
	actualizarMontoConvertido("montoUsd");
});
form.elements.montoBs.addEventListener("input", () => {
	ultimoCampoMontoEditado = "montoBs";
	actualizarMontoConvertido("montoBs");
});
form.elements.tipoTasa.addEventListener("change", () => {
	actualizarEtiquetaDivisa();
	actualizarMontoConvertido();
});
form.elements.tipoTasaDivisa.addEventListener("change", () => {
	actualizarEtiquetaDivisa();
	actualizarMontoConvertido();
});
for (const input of [tasaBcvInput, tasaEuroInput, tasaUsdtInput]) {
	input.addEventListener("input", () => {
		actualizarEstadoTasasEditadas();
		actualizarMontoConvertido();
	});
}
form.elements.fecha.addEventListener("change", () => {
	cargarTasasGuardadas(form.elements.fecha.value);
	if (usuarioActual) void cargarTasasFirestore(usuarioActual, form.elements.fecha.value);
});
tasasForm.addEventListener("submit", async (evento) => {
	evento.preventDefault();
	if (!usuarioActual) {
		const texto = "Inicia sesión con una cuenta autorizada antes de guardar las tasas.";
		mostrarEstadoTasas(texto, true);
		window.alert(texto);
		return;
	}
	if (!tasasForm.reportValidity()) {
		const texto = "Ingresa una Tasa BCV válida antes de guardar; Euro y USDT pueden quedar vacías.";
		mostrarEstadoTasas(texto, true);
		window.alert(texto);
		return;
	}

	const fecha = form.elements.fecha.value;
	if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
		const texto = "Selecciona una fecha válida para guardar las tasas.";
		mostrarEstadoTasas(texto, true);
		window.alert(texto);
		return;
	}
	const BCV = obtenerTasa("BCV");
	if (!Number.isFinite(BCV) || BCV <= 0 || BCV > 100000000) {
		const texto = "Ingresa una Tasa BCV válida mayor que cero.";
		mostrarEstadoTasas(texto, true);
		window.alert(texto);
		return;
	}
	const EURO = obtenerTasa("EURO") ?? BCV;
	const USDT = obtenerTasa("USDT") ?? BCV;

	const tasasAnteriores = tasasPorFecha[fecha];
	tasasPorFecha[fecha] = { BCV, EURO, USDT };
	try {
		localStorage.setItem(TASAS_STORAGE_KEY, JSON.stringify(tasasPorFecha));
		mostrarEstadoTasas(`Tasas guardadas localmente; sincronizando con Firestore…`, false);
	} catch (error) {
		console.error("No se pudieron guardar localmente las tasas del día.", error);
		if (tasasAnteriores) {
			tasasPorFecha[fecha] = tasasAnteriores;
		} else {
			delete tasasPorFecha[fecha];
		}
		const detalle = error instanceof Error ? error.message : String(error);
		const texto = `No se pudieron guardar localmente las tasas: ${detalle}`;
		mostrarEstadoTasas(texto, true);
		window.alert(texto);
		return;
	}
	tasaBcvInput.value = String(BCV);
	tasaEuroInput.value = String(EURO);
	tasaUsdtInput.value = String(USDT);
	actualizarMontoConvertido();
	const payload = {
		fecha,
		tasaBcv: BCV,
		tasaEuro: EURO,
		tasaUsdt: USDT,
		userId: usuarioActual.uid,
		updatedAt: serverTimestamp()
	};
	try {
		await setDoc(doc(db, "tasas_caja", fecha), payload, { merge: true });
		mostrarEstadoTasas(`Tasas guardadas en Firestore para ${formatearFecha(fecha)}.`, false);
		mostrarMensaje("", false);
	} catch (error) {
		console.error("No se pudieron guardar las tasas en Firestore.", error);
		if (pedirReconectarFirestore(error)) {
			mostrarEstadoTasas("Firestore pausó la conexión. Las tasas se conservaron localmente; recarga para reconectar.", true);
			return;
		}
		const code = error?.code || "sin código";
		const detail = error?.message || String(error);
		mostrarEstadoTasas(`Guardadas en este dispositivo, pero Firestore rechazó la sincronización (${code}).`, true);
		window.alert(`Error de Firebase: ${code} - ${detail}\nLas tasas quedaron guardadas localmente en este dispositivo.`);
	}
});
fechaResumen.addEventListener("change", () => {
	actualizarResumen();
	if (usuarioActual && !movimientosHistoricosCargados && movimientosFechaConsultada !== fechaResumen.value) {
		escucharMovimientos(usuarioActual);
	}
});
document.getElementById("exportar-xlsx").addEventListener("click", exportarXlsx);
toggleHistorial.addEventListener("click", () => {
	const abrir = !historialAbierto;
	if (abrir) asegurarMovimientosHistoricos();
	establecerHistorialAbierto(abrir);
});
for (const filtro of [filtroTipoMovimiento, filtroFechaMovimiento, filtroMesMovimiento]) {
	filtro.addEventListener("change", renderizarHistorial);
}
document.getElementById("limpiar-filtros-movimiento").addEventListener("click", () => {
	filtroTipoMovimiento.value = "";
	filtroFechaMovimiento.value = "";
	filtroMesMovimiento.value = "";
	renderizarHistorial();
});
establecerHistorialAbierto(false);
establecerGraficasAbiertas(true);
establecerClientasListadoAbierto(true);
establecerCitasArchivadasAbierto(false);
establecerEstadisticasAgendaAbierto(false);

if (toggleGraficas) {
	toggleGraficas.addEventListener("click", () => establecerGraficasAbiertas(!graficasAbiertas));
}
if (graficasPeriodo) {
	graficasPeriodo.addEventListener("change", actualizarGraficas);
}
let viewportGraficasEsMovil = window.matchMedia("(max-width: 768px)").matches;
window.addEventListener("resize", () => {
	const viewportEsMovil = window.matchMedia("(max-width: 768px)").matches;
	if (viewportEsMovil === viewportGraficasEsMovil) return;
	viewportGraficasEsMovil = viewportEsMovil;
	if (usuarioActual) actualizarGraficas();
});
if (toggleClientasListado) {
	toggleClientasListado.addEventListener("click", () => establecerClientasListadoAbierto(!clientasListadoAbierto));
}
if (toggleCitasArchivadas) {
	toggleCitasArchivadas.addEventListener("click", () => establecerCitasArchivadasAbierto(!citasArchivadasAbiertas));
}
if (toggleEstadisticasAgenda) {
	toggleEstadisticasAgenda.addEventListener("click", () => establecerEstadisticasAgendaAbierto(!estadisticasAgendaAbiertas));
}
if (irCuentasPorCobrar) {
	irCuentasPorCobrar.addEventListener("click", () => {
		seleccionarPestana("caja");
		seleccionarSubpestanaCaja("cobrar");
		filtroDeudaClientas.value = "deuda";
		establecerClientasListadoAbierto(true);
		renderizarClientasDeuda();
		clientasDeudaLista.scrollIntoView({ behavior: "smooth", block: "start" });
	});
}
if (irCuentasPorPagar) {
	irCuentasPorPagar.addEventListener("click", () => {
		seleccionarPestana("caja");
		seleccionarSubpestanaCaja("pagar");
		cuentasPorPagarLista.scrollIntoView({ behavior: "smooth", block: "start" });
	});
}
document.getElementById("cancelar-edicion-movimiento").addEventListener("click", cancelarEdicion);
filtroDeudaClientas.addEventListener("change", renderizarClientasDeuda);
clubRegistrarAbonoButton.addEventListener("click", async () => {
	if (!clientaClubActual || clubRegistrarAbonoButton.disabled) return;
	clubRegistrarAbonoButton.disabled = true;
	await registrarAbonoClienta(
		clientaClubActual,
		clubAbonoMontoInput.value,
		clubAbonoMetodoInput.value,
		clubAbonoACajaInput.checked
	);
	clubRegistrarAbonoButton.disabled = clientaClubActual.saldoPendienteUsd <= 0 || clubEnCurso;
});

let cuentaRechazada = false;

function validarSesionAdmin() {
	const user = auth.currentUser;
	if (!user) {
		return {
			ok: false,
			mensaje: "Tu sesión de administradora no está activa o expiró. Inicia sesión nuevamente con Google para continuar."
		};
	}
	const correo = typeof user.email === "string" ? user.email.trim().toLowerCase() : "";
	if (!correo || !CORREOS_ADMIN.has(correo)) {
		return {
			ok: false,
			mensaje: "Esta cuenta no está autorizada para administrar citas. Inicia sesión nuevamente con una cuenta autorizada."
		};
	}
	if (!user.emailVerified) {
		return {
			ok: false,
			mensaje: "Tu correo de Google no está verificado. Verifica tu correo e inicia sesión nuevamente para editar o eliminar citas."
		};
	}
	return { ok: true, user };
}

function esAdministradora() {
	return validarSesionAdmin().ok;
}

function mensajePermisoDenegadoCita(error, accion = "actualizar o eliminar la cita") {
	const texto = String(error?.message || "");
	if (error?.code === "permission-denied" || texto.includes("Missing or insufficient permissions")) {
		const sesion = validarSesionAdmin();
		if (!sesion.ok) return sesion.mensaje;
		return `Tu sesión no tiene permisos activos para ${accion}. Cierra sesión e inicia sesión nuevamente con tu cuenta de Google autorizada.`;
	}
	return error?.message || `No se pudo ${accion}.`;
}

function seleccionarPestana(pestana) {
	const lista = [
		[tabCaja, panelCaja, "caja"],
		[tabInventario, panelInventario, "inventario"],
		[tabEstadisticas, panelEstadisticas, "estadisticas"],
		[tabAgenda, panelAgenda, "agenda"],
		[tabClub, panelClub, "club"],
		[tabCatalogo, panelCatalogo, "catalogo"]
	];
	for (const [tab, panel, nombre] of lista) {
		const activo = nombre === pestana;
		if (tab) {
			tab.setAttribute("aria-selected", String(activo));
			tab.tabIndex = activo ? 0 : -1;
		}
		if (panel) {
			panel.hidden = !activo;
		}
	}
	if (pestana === "estadisticas") {
		actualizarGraficas();
	}
	if (pestana === "inventario" && !inventarioIdInput.value && !codigoInventarioEditadoManualmente) {
		inventarioCodigoInput.value = generarCodigoInventario(inventarioTipoSelect.value);
	}
	for (const railBtn of document.querySelectorAll("[data-rail-tab]")) {
		const activo = railBtn.dataset.railTab === pestana;
		railBtn.classList.toggle("is-active", activo);
		railBtn.setAttribute("aria-current", activo ? "page" : "false");
	}
	inicializarModuloPestana(pestana);
}

function inicializarModuloPestana(pestana) {
	if (!usuarioActual) return;
	switch (pestana) {
		case "inventario":
			if (!modulosCargados.inventario) {
				modulosCargados.inventario = true;
				escucharInventario(usuarioActual);
			}
			break;
		case "estadisticas":
			if (!modulosCargados.estadisticas) {
				modulosCargados.estadisticas = true;
				asegurarMovimientosHistoricos();
				asegurarFidelidad(usuarioActual);
				escucharCitas(usuarioActual);
			}
			actualizarGraficas();
			break;
		case "agenda":
			if (!modulosCargados.agenda) {
				modulosCargados.agenda = true;
				cargarConfiguracionAgenda();
				escucharConfigAgenda(usuarioActual);
				escucharCitas(usuarioActual);
			}
			break;
		case "club":
			modulosCargados.club = true;
			asegurarFidelidad(usuarioActual);
			break;
		case "catalogo":
			if (!modulosCargados.catalogo) {
				modulosCargados.catalogo = true;
				void cargarConfigImgBB();
				escucharCatalogoDisenos(usuarioActual);
			}
			break;
	}
}

const pestanasAdmin = [
	[tabCaja, "caja"],
	[tabInventario, "inventario"],
	[tabEstadisticas, "estadisticas"],
	[tabAgenda, "agenda"],
	[tabClub, "club"],
	[tabCatalogo, "catalogo"]
];
for (const [tab, nombre] of pestanasAdmin) {
	if (!tab) continue;
	tab.addEventListener("click", () => seleccionarPestana(nombre));
	tab.addEventListener("keydown", (evento) => {
		if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(evento.key)) return;
		evento.preventDefault();
		const indice = pestanasAdmin.findIndex(([pestana]) => pestana === tab);
		const siguienteIndice = evento.key === "Home"
			? 0
			: evento.key === "End"
				? pestanasAdmin.length - 1
				: (indice + (evento.key === "ArrowRight" ? 1 : -1) + pestanasAdmin.length) % pestanasAdmin.length;
		const [siguiente, siguienteNombre] = pestanasAdmin[siguienteIndice];
		seleccionarPestana(siguienteNombre);
		siguiente.focus();
	});
}

/* =========================================================
   Módulo de Inventario Odoo / Profit
   ========================================================= */
function seleccionarSubpestanaInventario(vista) {
	const esRegistro = vista === "registro";
	if (subtabInventarioRegistro) {
		subtabInventarioRegistro.classList.toggle("es-activa", esRegistro);
		subtabInventarioRegistro.setAttribute("aria-selected", String(esRegistro));
	}
	if (subtabInventarioStock) {
		subtabInventarioStock.classList.toggle("es-activa", !esRegistro);
		subtabInventarioStock.setAttribute("aria-selected", String(!esRegistro));
	}
	if (subpanelInventarioRegistro) subpanelInventarioRegistro.hidden = !esRegistro;
	if (subpanelInventarioStock) subpanelInventarioStock.hidden = esRegistro;
}

function seleccionarSubpestanaCaja(vista) {
	if (vista === "cobrar" || vista === "pagar") asegurarMovimientosHistoricos();
	if (vista === "cobrar") asegurarFidelidad(usuarioActual);
	const pestanas = [
		[subtabCajaMovimientos, subpanelCajaMovimientos, "movimientos"],
		[subtabCajaCobrar, subpanelCajaCobrar, "cobrar"],
		[subtabCajaPagar, subpanelCajaPagar, "pagar"]
	];
	for (const [tab, panel, nombre] of pestanas) {
		const activa = nombre === vista;
		if (tab) {
			tab.classList.toggle("es-activa", activa);
			tab.setAttribute("aria-selected", String(activa));
			tab.tabIndex = activa ? 0 : -1;
		}
		if (panel) panel.hidden = !activa;
	}
}

for (const [tab, vista] of [
	[subtabCajaMovimientos, "movimientos"],
	[subtabCajaCobrar, "cobrar"],
	[subtabCajaPagar, "pagar"]
]) {
	if (!tab) continue;
	tab.addEventListener("click", () => seleccionarSubpestanaCaja(vista));
	tab.addEventListener("keydown", (evento) => {
		if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(evento.key)) return;
		evento.preventDefault();
		const tabs = [
			[subtabCajaMovimientos, "movimientos"],
			[subtabCajaCobrar, "cobrar"],
			[subtabCajaPagar, "pagar"]
		].filter(([pestana]) => pestana);
		const indice = tabs.findIndex(([pestana]) => pestana === tab);
		const siguienteIndice = evento.key === "Home"
			? 0
			: evento.key === "End"
				? tabs.length - 1
				: (indice + (evento.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
		const [siguiente, siguienteVista] = tabs[siguienteIndice];
		seleccionarSubpestanaCaja(siguienteVista);
		siguiente.focus();
	});
}

if (subtabInventarioRegistro) {
	subtabInventarioRegistro.addEventListener("click", () => seleccionarSubpestanaInventario("registro"));
}
if (subtabInventarioStock) {
	subtabInventarioStock.addEventListener("click", () => seleccionarSubpestanaInventario("stock"));
}

function mostrarMensajeInventario(texto, esError = false) {
	if (!inventarioMensaje) return;
	inventarioMensaje.textContent = texto;
	inventarioMensaje.classList.toggle("es-error", Boolean(esError));
}

function generarCodigoInventario(tipo = "Insumo") {
	const prefijo = PREFIJOS_INVENTARIO[tipo] || "INS";
	const codigosExistentes = new Set(
		inventario.map((item) => String(item.codigo || "").trim().toUpperCase())
	);
	let mayorCorrelativo = 0;
	const patron = new RegExp(`^${prefijo}-(\\d+)$`, "i");
	for (const item of inventario) {
		const coincidencia = String(item.codigo || "").trim().match(patron);
		if (coincidencia) {
			const num = Number.parseInt(coincidencia[1], 10);
			if (Number.isFinite(num) && num > mayorCorrelativo) mayorCorrelativo = num;
		}
	}
	let siguiente = mayorCorrelativo + 1;
	let candidato = `${prefijo}-${String(siguiente).padStart(3, "0")}`;
	while (codigosExistentes.has(candidato)) {
		siguiente += 1;
		candidato = `${prefijo}-${String(siguiente).padStart(3, "0")}`;
	}
	return candidato;
}

function limpiarFormularioInventario(conservarMensaje = false) {
	if (!formInventario) return;
	formInventario.reset();
	inventarioIdInput.value = "";
	inventarioTipoSelect.value = "Líquido";
	inventarioCategoriaSelect.value = "Preparación y Uñas";
	inventarioAplicacionSelect.value = "Nivelación";
	inventarioCantidadInput.value = "1";
	inventarioStockMinimoInput.value = "2";
	codigoInventarioEditadoManualmente = false;
	inventarioCodigoInput.value = generarCodigoInventario(inventarioTipoSelect.value);
	inventarioFormTitulo.textContent = "Registrar o actualizar insumo";
	btnGuardarInventario.textContent = "Guardar insumo";
	btnLimpiarInventario.hidden = true;
	inventarioSugerencias.replaceChildren();
	inventarioSugerencias.hidden = true;
	if (!conservarMensaje) mostrarMensajeInventario("", false);
}

function cargarInsumoEnFormulario(item) {
	if (!item) return;
	seleccionarSubpestanaInventario("registro");
	inventarioIdInput.value = item.id;
	inventarioNombreInput.value = item.nombre;
	inventarioTipoSelect.value = PREFIJOS_INVENTARIO[item.tipo] ? item.tipo : "Insumo";
	inventarioCategoriaSelect.value = item.categoria || "Preparación y Uñas";
	inventarioAplicacionSelect.value = item.aplicacion || "Uso general";
	inventarioMarcaInput.value = item.marca || "";
	inventarioCodigoInput.value = item.codigo || generarCodigoInventario(inventarioTipoSelect.value);
	codigoInventarioEditadoManualmente = true;
	inventarioCantidadInput.value = String(item.cantidad ?? 0);
	inventarioStockMinimoInput.value = String(item.stockMinimo ?? 2);
	inventarioFormTitulo.textContent = `Editando: ${item.nombre}`;
	btnGuardarInventario.textContent = "Actualizar insumo";
	btnLimpiarInventario.hidden = false;
	inventarioSugerencias.replaceChildren();
	inventarioSugerencias.hidden = true;
	mostrarMensajeInventario(`Producto "${item.nombre}" cargado. Modifica la cantidad o los datos y guarda.`, false);
	inventarioNombreInput.focus();
}

function actualizarSugerenciasInventario() {
	if (!inventarioNombreInput || !inventarioSugerencias) return;
	const termino = inventarioNombreInput.value.trim().toLocaleLowerCase("es");
	if (termino.length < 2) {
		inventarioSugerencias.replaceChildren();
		inventarioSugerencias.hidden = true;
		return;
	}
	const coincidencias = inventario
		.filter((item) =>
			item.nombre.toLocaleLowerCase("es").includes(termino) ||
			item.codigo.toLocaleLowerCase("es").includes(termino) ||
			item.marca.toLocaleLowerCase("es").includes(termino)
		)
		.slice(0, 8);
	inventarioSugerencias.replaceChildren();
	for (const item of coincidencias) {
		const boton = document.createElement("button");
		boton.type = "button";
		boton.className = "club-sugerencia";
		boton.setAttribute("role", "option");
		const titulo = document.createElement("strong");
		titulo.textContent = `${item.nombre} (${item.codigo})`;
		const detalle = document.createElement("small");
		detalle.textContent = `${item.marca || "Sin marca"} · ${item.tipo} · Stock actual: ${item.cantidad}`;
		boton.append(titulo, detalle);
		boton.addEventListener("mousedown", (evento) => evento.preventDefault());
		boton.addEventListener("click", () => cargarInsumoEnFormulario(item));
		inventarioSugerencias.append(boton);
	}
	inventarioSugerencias.hidden = coincidencias.length === 0;
}

function renderizarInventario() {
	if (!inventarioListaTbody || !inventarioVacio) return;
	const termino = (buscarStockInput?.value || "").trim().toLocaleLowerCase("es");
	const tipoFiltro = filtroInventarioTipo?.value || "todos";
	const categoriaFiltro = filtroInventarioCategoria?.value || "todas";
	const stockFiltro = filtroInventarioStockBajo?.value || "todos";

	const filtrados = inventario
		.filter((item) => {
			const coincideTexto = !termino ||
				item.nombre.toLocaleLowerCase("es").includes(termino) ||
				item.codigo.toLocaleLowerCase("es").includes(termino) ||
				item.marca.toLocaleLowerCase("es").includes(termino);
			const coincideTipo = tipoFiltro === "todos" || item.tipo === tipoFiltro;
			const coincideCategoria = categoriaFiltro === "todas" || item.categoria === categoriaFiltro;
			const esBajo = item.cantidad <= item.stockMinimo;
			const coincideStock = stockFiltro === "todos" || (stockFiltro === "bajo" && esBajo);
			return coincideTexto && coincideTipo && coincideCategoria && coincideStock;
		})
		.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

	inventarioListaTbody.replaceChildren();
	inventarioVacio.hidden = filtrados.length > 0;
	inventarioVacio.textContent = inventario.length && !filtrados.length
		? "No hay insumos que coincidan con los filtros aplicados."
		: "No hay insumos registrados en el inventario.";

	for (const item of filtrados) {
		const fila = document.createElement("tr");
		const esBajo = item.cantidad <= item.stockMinimo;

		const celdaCodigo = document.createElement("td");
		const badgeCodigo = document.createElement("span");
		badgeCodigo.className = "inventario-codigo-badge";
		badgeCodigo.textContent = item.codigo || "—";
		celdaCodigo.append(badgeCodigo);

		const celdaNombre = document.createElement("td");
		celdaNombre.textContent = item.nombre;
		if (item.categoria) {
			const subCat = document.createElement("small");
			subCat.style.display = "block";
			subCat.style.color = "var(--texto-suave)";
			subCat.style.fontSize = "0.76rem";
			subCat.textContent = item.categoria;
			celdaNombre.append(subCat);
		}

		const celdaMarca = crearCelda(item.marca || "Genérica");

		const celdaTipo = document.createElement("td");
		const tagTipo = document.createElement("span");
		tagTipo.className = "inventario-tipo-tag";
		tagTipo.textContent = item.tipo || "Insumo";
		celdaTipo.append(tagTipo);

		const celdaAplicacion = crearCelda(item.aplicacion || "Uso general");

		const celdaCantidad = document.createElement("td");
		celdaCantidad.style.textAlign = "center";
		const controles = document.createElement("div");
		controles.className = "inventario-stock-controles";

		const btnRestar = document.createElement("button");
		btnRestar.type = "button";
		btnRestar.className = "inventario-btn-stock";
		btnRestar.textContent = "−";
		btnRestar.title = "Descontar 1 unidad";
		btnRestar.setAttribute("aria-label", `Restar 1 a ${item.nombre}`);
		btnRestar.disabled = item.cantidad <= 0;
		btnRestar.addEventListener("click", () => ajustarStockInventario(item, -1));

		const valorStock = document.createElement("span");
		valorStock.className = `inventario-stock-valor${esBajo ? " es-bajo" : ""}`;
		valorStock.textContent = String(item.cantidad);
		if (esBajo) {
			valorStock.title = `Stock bajo (mínimo recomendado: ${item.stockMinimo})`;
		}

		const btnSumar = document.createElement("button");
		btnSumar.type = "button";
		btnSumar.className = "inventario-btn-stock";
		btnSumar.textContent = "+";
		btnSumar.title = "Sumar 1 unidad";
		btnSumar.setAttribute("aria-label", `Sumar 1 a ${item.nombre}`);
		btnSumar.addEventListener("click", () => ajustarStockInventario(item, 1));

		controles.append(btnRestar, valorStock, btnSumar);
		celdaCantidad.append(controles);

		if (esBajo) {
			const aviso = document.createElement("small");
			aviso.style.display = "block";
			aviso.style.color = "#b3261e";
			aviso.style.fontSize = "0.74rem";
			aviso.style.fontWeight = "600";
			aviso.textContent = item.cantidad === 0 ? "Agotado" : `⚠️ Mín: ${item.stockMinimo}`;
			celdaCantidad.append(aviso);
		}

		const celdaAcciones = document.createElement("td");
		const btnEditar = document.createElement("button");
		btnEditar.type = "button";
		btnEditar.className = "caja-editar";
		btnEditar.textContent = "Editar";
		btnEditar.addEventListener("click", () => cargarInsumoEnFormulario(item));

		const btnEliminar = document.createElement("button");
		btnEliminar.type = "button";
		btnEliminar.className = "caja-eliminar";
		btnEliminar.textContent = "Eliminar";
		btnEliminar.addEventListener("click", () => eliminarInsumoInventario(item));

		celdaAcciones.append(btnEditar, btnEliminar);
		fila.append(celdaCodigo, celdaNombre, celdaMarca, celdaTipo, celdaAplicacion, celdaCantidad, celdaAcciones);
		inventarioListaTbody.append(fila);
	}
}

async function ajustarStockInventario(item, delta) {
	if (!esAdministradora()) return;
	if (delta < 0 && item.cantidad <= 0) return;
	try {
		await updateDoc(doc(db, "inventario", item.id), {
			cantidad: increment(delta),
			updatedAt: serverTimestamp()
		});
	} catch (error) {
		console.error("No se pudo ajustar el stock del producto.", error);
		if (pedirReconectarFirestore(error)) {
			mostrarMensajeInventario("Firestore pausó la conexión. Recarga el panel para verificar el stock antes de volver a intentarlo.", true);
			return;
		}
		mostrarMensajeInventario("No se pudo actualizar la cantidad en Firestore.", true);
	}
}

async function eliminarInsumoInventario(item) {
	if (!esAdministradora()) return;
	if (!window.confirm(`¿Eliminar "${item.nombre}" (${item.codigo}) del inventario?`)) return;
	try {
		await deleteDoc(doc(db, "inventario", item.id));
		if (inventarioIdInput.value === item.id) {
			limpiarFormularioInventario(true);
		}
		mostrarMensajeInventario("Insumo eliminado del inventario.", false);
	} catch (error) {
		console.error("No se pudo eliminar el insumo.", error);
		if (pedirReconectarFirestore(error)) {
			mostrarMensajeInventario("Firestore pausó la conexión. Recarga el panel para verificar si el insumo se eliminó.", true);
			return;
		}
		mostrarMensajeInventario("No se pudo eliminar el insumo. Revisa tu conexión.", true);
	}
}

function escucharInventario(usuario) {
	if (cancelarInventario) cancelarInventario();
	inventario = [];
	renderizarInventario();
	cancelarInventario = onSnapshot(inventarioRef, (snapshot) => {
		if (!usuarioActual || usuarioActual.uid !== usuario.uid) return;
		inventario = snapshot.docs.map((documento) => {
			const datos = documento.data();
			return {
				id: documento.id,
				nombre: typeof datos.nombre === "string" ? datos.nombre.trim() : "Sin nombre",
				tipo: typeof datos.tipo === "string" ? datos.tipo : "Insumo",
				categoria: typeof datos.categoria === "string" ? datos.categoria : "Preparación y Uñas",
				aplicacion: typeof datos.aplicacion === "string" ? datos.aplicacion : "Uso general",
				marca: typeof datos.marca === "string" ? datos.marca.trim() : "Genérica",
				codigo: typeof datos.codigo === "string" ? datos.codigo.trim().toUpperCase() : "",
				cantidad: Math.max(0, Math.floor(Number(datos.cantidad) || 0)),
				stockMinimo: Math.max(0, Math.floor(Number(datos.stockMinimo) || 0))
			};
		});
		if (!inventarioIdInput.value && !codigoInventarioEditadoManualmente && inventarioCodigoInput) {
			inventarioCodigoInput.value = generarCodigoInventario(inventarioTipoSelect.value);
		}
		renderizarInventario();
	}, (error) => {
		console.error("No se pudo escuchar la colección inventario.", error);
		if (pedirReconectarFirestore(error)) {
			mostrarMensajeInventario("Firestore pausó la conexión. Recarga el panel para reconectar.", true);
			return;
		}
		mostrarMensajeInventario("No se pudo cargar el inventario. Revisa las reglas de Firestore.", true);
	});
}

if (inventarioTipoSelect) {
	inventarioTipoSelect.addEventListener("change", () => {
		if (!codigoInventarioEditadoManualmente) {
			inventarioCodigoInput.value = generarCodigoInventario(inventarioTipoSelect.value);
		}
	});
}
if (inventarioCodigoInput) {
	inventarioCodigoInput.addEventListener("input", () => {
		codigoInventarioEditadoManualmente = true;
	});
}
if (btnRegenerarCodigo) {
	btnRegenerarCodigo.addEventListener("click", () => {
		codigoInventarioEditadoManualmente = false;
		inventarioCodigoInput.value = generarCodigoInventario(inventarioTipoSelect.value);
	});
}
if (btnLimpiarInventario) {
	btnLimpiarInventario.addEventListener("click", () => limpiarFormularioInventario(false));
}
if (inventarioNombreInput) {
	inventarioNombreInput.addEventListener("input", actualizarSugerenciasInventario);
	inventarioNombreInput.addEventListener("focus", actualizarSugerenciasInventario);
	inventarioNombreInput.addEventListener("blur", () => {
		window.setTimeout(() => {
			if (!inventarioSugerencias.matches(":hover")) inventarioSugerencias.hidden = true;
		}, 150);
	});
}
for (const controlFiltro of [buscarStockInput, filtroInventarioTipo, filtroInventarioCategoria, filtroInventarioStockBajo]) {
	if (!controlFiltro) continue;
	controlFiltro.addEventListener("input", renderizarInventario);
	controlFiltro.addEventListener("change", renderizarInventario);
}

if (formInventario) {
	formInventario.addEventListener("submit", async (evento) => {
		evento.preventDefault();
		if (!esAdministradora() || guardandoInventario) return;
		if (!formInventario.reportValidity()) {
			mostrarMensajeInventario("Completa todos los campos obligatorios del insumo.", true);
			return;
		}
		const idEdicion = inventarioIdInput.value.trim();
		const nombre = inventarioNombreInput.value.trim();
		const tipo = inventarioTipoSelect.value;
		const categoria = inventarioCategoriaSelect.value;
		const aplicacion = inventarioAplicacionSelect.value;
		const marca = inventarioMarcaInput.value.trim() || "Genérica / Sin marca";
		const codigo = (inventarioCodigoInput.value.trim() || generarCodigoInventario(tipo)).toUpperCase();
		const cantidad = Math.max(0, Math.floor(Number(inventarioCantidadInput.value) || 0));
		const stockMinimo = Math.max(0, Math.floor(Number(inventarioStockMinimoInput.value) || 0));

		if (!nombre || !codigo) {
			mostrarMensajeInventario("El nombre y el código del producto son obligatorios.", true);
			return;
		}
		const duplicadoCodigo = inventario.find((item) => item.codigo === codigo && item.id !== idEdicion);
		if (duplicadoCodigo) {
			mostrarMensajeInventario(`El código ${codigo} ya pertenece a "${duplicadoCodigo.nombre}". Pulsa "Auto" para generar uno nuevo.`, true);
			return;
		}

		guardandoInventario = true;
		btnGuardarInventario.disabled = true;
		try {
			const payload = {
				nombre,
				tipo,
				categoria,
				aplicacion,
				marca,
				codigo,
				cantidad,
				stockMinimo,
				updatedAt: serverTimestamp()
			};
			if (idEdicion) {
				await updateDoc(doc(db, "inventario", idEdicion), payload);
				limpiarFormularioInventario(true);
				mostrarMensajeInventario(`✅ Insumo "${nombre}" (${codigo}) actualizado correctamente.`, false);
			} else {
				await addDoc(inventarioRef, {
					...payload,
					userId: usuarioActual.uid,
					createdAt: serverTimestamp()
				});
				limpiarFormularioInventario(true);
				mostrarMensajeInventario(`✅ Insumo "${nombre}" registrado con código ${codigo}.`, false);
			}
		} catch (error) {
			console.error("No se pudo guardar el insumo en Firestore.", error);
			if (pedirReconectarFirestore(error)) {
				mostrarMensajeInventario("Firestore pausó la conexión. Recarga el panel para verificar si el insumo se guardó.", true);
				return;
			}
			const code = error?.code || "sin código";
			mostrarMensajeInventario(`Error al guardar el insumo (${code}). Revisa tu conexión y permisos.`, true);
		} finally {
			guardandoInventario = false;
			btnGuardarInventario.disabled = false;
		}
	});
}

function normalizarTelefonoVE(rawTelefono) {
	const entrada = String(rawTelefono || "").trim();
	if (!entrada) return "";
	const empiezaConMas = entrada.startsWith("+");
	const digitos = entrada.replace(/\D/g, "");
	let normalizado = "";
	if (empiezaConMas) {
		if (digitos.startsWith("58") && digitos.length === 12) normalizado = `+${digitos}`;
	} else if (digitos.startsWith("58") && digitos.length === 12) {
		normalizado = `+${digitos}`;
	} else if (digitos.startsWith("0") && digitos.length === 11) {
		normalizado = `+58${digitos.slice(1)}`;
	} else if (digitos.length === 10) {
		normalizado = `+58${digitos}`;
	}
	return /^\+58\d{10}$/.test(normalizado) ? normalizado : "";
}

function telefonoValido(telefono) {
	return /^\+58\d{10}$/.test(telefono);
}

async function buscarFichasPorTelefono(telefono, excluirDocId = "") {
	const normalizado = normalizarTelefonoVE(telefono);
	if (!telefonoValido(normalizado)) return [];
	const fichas = new Map(
		clientas
			.filter((clienta) =>
				clienta.docId !== excluirDocId &&
				normalizarTelefonoVE(clienta.telefonoNormalizado || clienta.telefono) === normalizado
			)
			.map((clienta) => [clienta.docId, clienta])
	);
	for (const campo of ["telefonoNormalizado", "telefono"]) {
		const valores = campo === "telefono"
			? [normalizado, normalizado.slice(1), `0${normalizado.slice(3)}`]
			: [normalizado];
		for (const valor of valores) {
			const encontrados = await getDocs(query(fidelidadRef, where(campo, "==", valor)));
			for (const documento of encontrados.docs) {
				if (documento.id === excluirDocId) continue;
				if (normalizarTelefonoVE(documento.data().telefonoNormalizado || documento.data().telefono) !== normalizado) continue;
				fichas.set(documento.id, datosDeTarjeta(documento));
			}
		}
	}
	return [...fichas.values()];
}

function obtenerDescuentoActual(referidosCiclo, sellos) {
	const bonoReferidas = Math.min(2, Math.max(0, referidosCiclo)) * 2.5;
	const premioBase = sellos >= TOTAL_SELLOS ? 15 : 0;
	return premioBase + bonoReferidas;
}

function porcentajeTexto(porcentaje) {
	return `${String(porcentaje).replace(".", ",")}%`;
}

function establecerMensajeClub(texto, esError = false) {
	clubAdminMensaje.textContent = texto;
	clubAdminMensaje.classList.toggle("es-error", esError);
}

function generarPin() {
	const limite = Math.floor(0x100000000 / 10000) * 10000;
	const valorAleatorio = new Uint32Array(1);
	do {
		crypto.getRandomValues(valorAleatorio);
	} while (valorAleatorio[0] >= limite);
	return String(valorAleatorio[0] % 10000).padStart(4, "0");
}

function temaDeTarjeta(clienta) {
	const fuente = `${clienta.telefono || ""}${clienta.pin || ""}`;
	let hash = 2166136261;
	for (let indice = 0; indice < fuente.length; indice += 1) {
		hash ^= fuente.charCodeAt(indice);
		hash = Math.imul(hash, 16777619);
	}
	return TEMAS_TARJETA[(hash >>> 0) % TEMAS_TARJETA.length];
}

function datosDeTarjeta(documento) {
	const datos = documento.data();
	const sellos = Number(datos.sellos ?? datos.visitas ?? 0);
	return {
		docId: documento.id,
		telefono: normalizarTelefonoVE(datos.telefonoNormalizado || datos.telefono),
		telefonoNormalizado: normalizarTelefonoVE(datos.telefonoNormalizado || datos.telefono),
		pin: typeof datos.pin === "string" ? datos.pin : "",
		nombre: typeof datos.nombre === "string" && datos.nombre.trim() ? datos.nombre.trim() : "Clienta MayNails",
		categoriaClienta: CATEGORIAS_CLIENTA.includes(datos.categoriaClienta) ? datos.categoriaClienta : "Clienta Nueva",
		notaTarifa: typeof datos.notaTarifa === "string" ? datos.notaTarifa.trim().slice(0, 160) : "",
		referidosCiclo: Number.isFinite(Number(datos.referidosCiclo ?? datos.referidosConfirmados))
			? Math.min(2, Math.max(0, Math.floor(Number(datos.referidosCiclo ?? datos.referidosConfirmados))))
			: 0,
		referidaPor: typeof datos.referidaPor === "string" ? normalizarTelefonoVE(datos.referidaPor) : "",
		sellos: Number.isFinite(sellos) ? Math.min(TOTAL_SELLOS, Math.max(0, Math.floor(sellos))) : 0,
		ultimaVisita: datos.ultimaVisita ?? null,
		premioDisponible: datos.premioDisponible === true,
		saldoPendienteUsd: Number.isFinite(Number(datos.saldoPendienteUsd))
			? Math.max(0, Math.round((Number(datos.saldoPendienteUsd) + Number.EPSILON) * 100) / 100)
			: 0,
		detalleDeuda: typeof datos.detalleDeuda === "string" ? datos.detalleDeuda.trim().slice(0, 500) : "",
		fechaDeuda: typeof datos.fechaDeuda === "string" && /^\d{4}-\d{2}-\d{2}$/.test(datos.fechaDeuda)
			? datos.fechaDeuda
			: ""
	};
}

function actualizarEstadoDeudaFicha(clienta) {
	const tieneDeuda = clienta.saldoPendienteUsd > 0;
	clubDeudaEstado.textContent = tieneDeuda ? "⚠️ Debe / Fiado" : "Al día";
	clubDeudaEstado.classList.toggle("tiene-deuda", tieneDeuda);
	clubDeudaResumen.textContent = tieneDeuda
		? `Saldo pendiente: ${formatoDinero.format(clienta.saldoPendienteUsd)}${clienta.fechaDeuda ? ` · Desde ${formatearFecha(clienta.fechaDeuda)}` : ""}`
		: "Sin saldo pendiente.";
	clubSaldoPendienteInput.value = clienta.saldoPendienteUsd ? clienta.saldoPendienteUsd.toFixed(2) : "0.00";
	clubDetalleDeudaInput.value = clienta.detalleDeuda;
	clubFechaDeudaInput.value = clienta.fechaDeuda;
	clubRegistrarAbonoButton.disabled = !tieneDeuda || clubEnCurso;
}

function renderizarTarjetaClub(clienta) {
	clientaClubActual = clienta;
	clubTarjeta.classList.remove(...TEMAS_TARJETA.map((tema) => `tema-${tema}`));
	clubTarjeta.classList.add(`tema-${temaDeTarjeta(clienta)}`);
	clubClientaNombre.textContent = clienta.nombre;
	clubClientaPin.textContent = clienta.pin || "No disponible";
	clubClientaCategoria.textContent = clienta.categoriaClienta;
	clubClientaCategoria.className = `club-categoria-badge club-categoria-${clienta.categoriaClienta.toLowerCase().replaceAll(" ", "-")}`;
	clubClientaNota.textContent = clienta.notaTarifa ? `Nota / Tarifa acordada: ${clienta.notaTarifa}` : "";
	clubClientaNota.hidden = !clienta.notaTarifa;
	actualizarEstadoDeudaFicha(clienta);
	const premioDisponible = clienta.premioDisponible || clienta.sellos >= TOTAL_SELLOS;
	const sellos = Math.min(clienta.sellos, TOTAL_SELLOS);
	const referidosCiclo = Math.min(2, Math.max(0, Math.floor(clienta.referidosCiclo || 0)));
	const premioBaseDisponible = clienta.premioDisponible || sellos >= TOTAL_SELLOS;
	const porcentajeDescuento = obtenerDescuentoActual(referidosCiclo, premioBaseDisponible ? TOTAL_SELLOS : sellos);
	clubVisitasResumen.textContent = `${sellos} de ${TOTAL_SELLOS} visitas`;
	clubVisitasProgreso.style.width = `${sellos / TOTAL_SELLOS * 100}%`;
	clubProgresoPista.setAttribute("aria-valuenow", String(sellos));
	clubReferidasResumen.textContent = referidosCiclo >= 2
		? "2/2 · +5% disponible"
		: `${referidosCiclo}/2 · +${porcentajeTexto(referidosCiclo * 2.5)} disponible`;
	clubReferidasProgreso.style.width = `${referidosCiclo / 2 * 100}%`;
	clubTarjeta.querySelector(".admin-club-referidas .fidelidad-progreso-pista")
		.setAttribute("aria-valuenow", String(referidosCiclo));
	clubReferidosPorcentaje.textContent = porcentajeDescuento > 0
		? `${porcentajeTexto(porcentajeDescuento)}${referidosCiclo ? " con Bono Referidas" : ""}`
		: "0% (completa 4 visitas para el 15% base)";
	clubReferidaPor.textContent = clienta.referidaPor ? `Referida por: ${clienta.referidaPor}` : "";
	clubReferidaPor.hidden = !clienta.referidaPor;
	clubSellosGrid.replaceChildren();

	for (let indice = 0; indice < TOTAL_SELLOS; indice += 1) {
		const sello = document.createElement("div");
		const completado = indice < sellos;
		sello.className = `fidelidad-sello${completado ? " esta-completo" : ""}`;
		sello.setAttribute("aria-label", `Visita ${indice + 1}: ${completado ? "sellada" : "pendiente"}`);
		sello.textContent = completado ? "♥" : String(indice + 1);
		clubSellosGrid.append(sello);
	}

	const espacioPremio = document.createElement("div");
	espacioPremio.className = `fidelidad-sello fidelidad-sello-premio${porcentajeDescuento > 0 ? " premio-desbloqueado" : ""}`;
	espacioPremio.setAttribute("aria-label", `Descuento disponible: ${porcentajeTexto(porcentajeDescuento)}`);
	espacioPremio.innerHTML = `<span>Disponible</span><strong>${porcentajeTexto(porcentajeDescuento)}</strong>`;
	clubSellosGrid.append(espacioPremio);
	clubPremioEstado.textContent = premioBaseDisponible
		? `¡Premio base desbloqueado! Puede canjear ${porcentajeTexto(porcentajeDescuento)} en su próxima cita.`
		: referidosCiclo
			? `Bono disponible: ${porcentajeTexto(porcentajeDescuento)} para usar en cada cita. Faltan ${TOTAL_SELLOS - sellos} ${TOTAL_SELLOS - sellos === 1 ? "visita" : "visitas"} para activar el 15% base.`
			: `Faltan ${TOTAL_SELLOS - sellos} ${TOTAL_SELLOS - sellos === 1 ? "visita" : "visitas"} para activar el 15% base.`;

	const urlTarjeta = new URL("https://m41k3l.github.io/maynails/fidelidad.html");
	urlTarjeta.searchParams.set("tel", clienta.telefono);
	urlTarjeta.searchParams.set("pin", clienta.pin);
	clubQrCode.replaceChildren();
	clubQrDescargar.disabled = true;
	clubQrMensaje.textContent = "";
	try {
		if (!window.QRCode) throw new Error("No se pudo cargar la librería de códigos QR.");
		new window.QRCode(clubQrCode, {
			text: urlTarjeta.href,
			width: 200,
			height: 200,
			colorDark: "#6E212A",
			colorLight: "#FFFFFF",
			correctLevel: window.QRCode.CorrectLevel.H
		});
		if (!clubQrCode.querySelector("canvas, img")) {
			throw new Error("No se pudo generar el código QR.");
		}
		clubQrDescargar.disabled = false;
	} catch (error) {
		console.error("No se pudo generar el código QR de la clienta.", error);
		clubQrMensaje.textContent = "No se pudo generar el QR. Revisa tu conexión e inténtalo de nuevo.";
	}
	const textoTarjeta = `Hola, ${clienta.nombre}. Aquí está tu tarjeta de fidelidad de MayNails: ${urlTarjeta.href}\n\nTeléfono: ${clienta.telefono}\nPIN de acceso: ${clienta.pin}\n\n${premioDisponible ? `¡Lista para canjear ${porcentajeTexto(porcentajeDescuento)} de descuento en su 5ta visita!` : `Al completar 4 visitas, tendrás ${porcentajeTexto(porcentajeDescuento)} de descuento en tu 5ta visita. Invita amigas para subirlo hasta 20%.`}`;
	clubWhatsApp.href = `https://wa.me/${clienta.telefono.replace(/\D/g, "")}?text=${encodeURIComponent(textoTarjeta)}`;
	clubSumarVisita.disabled = premioDisponible || clubEnCurso;
	clubCanjearPremio.disabled = porcentajeDescuento <= 0 || clubEnCurso;
	clubCanjearPremio.textContent = premioBaseDisponible ? "Canjear premio (reiniciar ciclo)" : "Aplicar bono de referidas";
	clubMostrarCambioPin.disabled = clubEnCurso;
	clubCambioPinForm.querySelector("button[type='submit']").disabled = clubEnCurso;
	clubTarjeta.hidden = false;
}

function actualizarTotalCuentasPorCobrar() {
	const total = clientas.reduce((suma, clienta) => suma + (clienta.saldoPendienteUsd || 0), 0);
	const resumenPorCobrar = document.getElementById("metric-cuentas-por-cobrar");
	if (resumenPorCobrar) resumenPorCobrar.textContent = formatoDinero.format(total);
	const tarjetaPorCobrar = document.getElementById("total-por-cobrar");
	if (tarjetaPorCobrar) tarjetaPorCobrar.textContent = formatoDinero.format(total);
}

function llenarSelectorClientasFiado() {
	const seleccionado = clientaFiadoSelect.value;
	clientaFiadoSelect.replaceChildren(new Option("Selecciona una clienta registrada", ""));
	for (const clienta of [...clientas].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))) {
		clientaFiadoSelect.add(new Option(`${clienta.nombre} · ${clienta.telefono || "Sin teléfono"} · Debe ${formatoDinero.format(clienta.saldoPendienteUsd)}`, clienta.docId));
	}
	clientaFiadoSelect.add(new Option("Registrar una nueva clienta…", "__nueva__"));
	if (clientas.some((clienta) => clienta.docId === seleccionado)) clientaFiadoSelect.value = seleccionado;
	else if (seleccionado === "__nueva__") clientaFiadoSelect.value = seleccionado;
}

function actualizarCamposFiado() {
	const esGasto = form.elements.tipo.value === "gasto";
	const esFiado = !esGasto && (marcarFiadoInput.checked || form.elements.metodo.value === METODO_FIADO);
	if (esFiado) asegurarFidelidad(usuarioActual);
	marcarFiadoEtiqueta.textContent = esGasto
		? "Marcar como Compra fiada / Préstamo (Cuenta por pagar)"
		: "Marcar como Fiado / Pago pendiente (Cuenta por cobrar)";
	cuentaPorPagarCampos.hidden = !esGasto || !marcarFiadoInput.checked;
	acreedorCuentaPagarInput.required = esGasto && marcarFiadoInput.checked;
	marcarFiadoInput.checked = esGasto
		? marcarFiadoInput.checked
		: esFiado;
	clientaFiadoCampo.hidden = esGasto || !esFiado;
	clientaFiadoSelect.required = !esGasto && esFiado;
	const esNueva = !esGasto && esFiado && clientaFiadoSelect.value === "__nueva__";
	clientaFiadoNuevaCampo.hidden = !esNueva;
	clientaFiadoNombreInput.required = esNueva;
	clientaFiadoTelefonoInput.required = false;
	if (!esNueva) {
		clientaFiadoNombreInput.value = "";
		clientaFiadoTelefonoInput.value = "";
	}
}

function crearControlAbono(clienta) {
	const seccion = document.createElement("div");
	seccion.className = "admin-lista-abono";
	const montoLabel = document.createElement("label");
	montoLabel.textContent = "Abono (USD)";
	const montoInput = document.createElement("input");
	montoInput.type = "text";
	montoInput.inputMode = "decimal";
	montoInput.placeholder = "0.00";
	montoInput.setAttribute("aria-label", `Monto del abono para ${clienta.nombre}, en USD`);
	montoInput.addEventListener("input", limitarEntradaDecimal);
	montoLabel.append(montoInput);
	const metodoLabel = document.createElement("label");
	metodoLabel.textContent = "Método de pago";
	const metodoSelect = document.createElement("select");
	for (const metodo of METODOS.filter((item) => item !== METODO_FIADO)) {
		metodoSelect.add(new Option(metodo === "Efectivo" ? "Efectivo (USD)" : metodo, metodo));
	}
	metodoLabel.append(metodoSelect);
	const cajaLabel = document.createElement("label");
	cajaLabel.className = "admin-deuda-checkbox";
	const cajaCheckbox = document.createElement("input");
	cajaCheckbox.type = "checkbox";
	cajaCheckbox.checked = true;
	cajaLabel.append(cajaCheckbox, document.createTextNode("Registrar también como ingreso en caja"));
	const boton = document.createElement("button");
	boton.type = "button";
	boton.className = "caja-exportar";
	boton.textContent = "Registrar Abono / Saldar Deuda";
	boton.disabled = clienta.saldoPendienteUsd <= 0;
	boton.addEventListener("click", async () => {
		boton.disabled = true;
		await registrarAbonoClienta(clienta, montoInput.value, metodoSelect.value, cajaCheckbox.checked);
		boton.disabled = clienta.saldoPendienteUsd <= 0;
	});
	seccion.append(montoLabel, metodoLabel, cajaLabel, boton);
	return seccion;
}

function renderizarClientasDeuda() {
	llenarSelectorClientasFiado();
	const filtro = filtroDeudaClientas.value;
	if (filtro !== "todas") {
		establecerClientasListadoAbierto(true);
	}
	const filtradas = [...clientas]
		.filter((clienta) => filtro === "todas" || (filtro === "deuda" ? clienta.saldoPendienteUsd > 0 : clienta.saldoPendienteUsd <= 0))
		.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
	clientasDeudaLista.replaceChildren();
	clientasDeudaVacio.hidden = filtradas.length > 0;
	for (const clienta of filtradas) {
		const tarjeta = document.createElement("article");
		tarjeta.className = `admin-clienta-cuenta${clienta.saldoPendienteUsd > 0 ? " tiene-deuda" : ""}`;
		const encabezado = document.createElement("div");
		encabezado.className = "admin-clienta-cuenta-cabecera";
		const identidad = document.createElement("div");
		const nombre = document.createElement("h4");
		nombre.textContent = clienta.nombre;
		const telefono = document.createElement("p");
		telefono.textContent = clienta.telefono || "Sin teléfono registrado";
		identidad.append(nombre, telefono);
		const estado = document.createElement("strong");
		estado.className = "admin-deuda-estado";
		estado.textContent = clienta.saldoPendienteUsd > 0 ? "⚠️ Debe / Fiado" : "Al día";
		encabezado.append(identidad, estado);
		const saldo = document.createElement("p");
		saldo.className = "admin-clienta-saldo";
		saldo.textContent = clienta.saldoPendienteUsd > 0
			? `Saldo pendiente: ${formatoDinero.format(clienta.saldoPendienteUsd)}`
			: "Sin saldo pendiente";
		tarjeta.append(encabezado, saldo);
		if (clienta.detalleDeuda) {
			const detalle = document.createElement("p");
			detalle.className = "admin-clienta-detalle";
			detalle.textContent = clienta.detalleDeuda;
			tarjeta.append(detalle);
		}
		if (clienta.fechaDeuda) {
			const fecha = document.createElement("small");
			fecha.textContent = `Fecha de deuda: ${formatearFecha(clienta.fechaDeuda)}`;
			tarjeta.append(fecha);
		}
		const abono = crearControlAbono(clienta);
		tarjeta.append(abono);
		const abrirFicha = document.createElement("button");
		abrirFicha.type = "button";
		abrirFicha.className = "caja-exportar";
		abrirFicha.textContent = "Abrir ficha de clienta";
		abrirFicha.addEventListener("click", () => {
			seleccionarPestana("club");
			abrirFichaClienta(clienta);
		});
		tarjeta.append(abrirFicha);
		if (clienta.saldoPendienteUsd > 0) {
			const eliminarDeuda = document.createElement("button");
			eliminarDeuda.type = "button";
			eliminarDeuda.className = "caja-cita-eliminar";
			eliminarDeuda.textContent = "Eliminar deuda";
			eliminarDeuda.addEventListener("click", () => eliminarDeudaClienta(clienta, eliminarDeuda));
			tarjeta.append(eliminarDeuda);
		}
		clientasDeudaLista.append(tarjeta);
	}
	actualizarTotalCuentasPorCobrar();
	if (toggleClientasListado) {
		toggleClientasListado.textContent = clientasListadoAbierto
			? "Ocultar listado"
			: `Mostrar listado (${clientas.length})`;
	}
	actualizarContadoresRapidos();
}

function escucharFidelidad(usuario) {
	if (cancelarFidelidad) cancelarFidelidad();
	fidelidadCargada = false;
	clientas = [];
	renderizarClientasDeuda();
	cancelarFidelidad = onSnapshot(fidelidadRef, (snapshot) => {
		if (!usuarioActual || usuarioActual.uid !== usuario.uid) return;
		fidelidadCargada = true;
		clientas = snapshot.docs.map(datosDeTarjeta);
		renderizarClientasDeuda();
		renderizarHistorial();
		if (clientaClubActual) {
			const actualizada = clientas.find((clienta) => clienta.docId === clientaClubActual.docId);
			if (actualizada) {
				clientaClubActual = actualizada;
				actualizarEstadoDeudaFicha(actualizada);
			}
		}
	}, (error) => {
		console.error("No se pudieron cargar las fichas de fidelidad.", error);
		if (pedirReconectarFirestore(error)) {
			establecerMensajeClub("Firestore pausó la conexión. Recarga el panel para volver a conectarte.", true);
			return;
		}
		establecerMensajeClub("No se pudieron cargar las clientas y sus saldos. Revisa la conexión y los permisos de Firestore.", true);
	});
}

function asegurarFidelidad(usuario = usuarioActual) {
	if (!usuario || modulosCargados.fidelidad) return;
	modulosCargados.fidelidad = true;
	escucharFidelidad(usuario);
}

async function registrarAbonoClienta(clienta, valor, metodo, registrarEnCaja) {
	if (!esAdministradora()) return;
	const abono = Math.round((normalizarDecimal(valor) + Number.EPSILON) * 100) / 100;
	const saldoActual = Number.isFinite(clienta.saldoPendienteUsd) ? clienta.saldoPendienteUsd : 0;
	if (!Number.isFinite(abono) || abono <= 0 || abono > saldoActual) {
		const texto = "Ingresa un abono mayor que $0 y no superior al saldo pendiente.";
		establecerMensajeClub(texto, true);
		mostrarMensaje(texto, true);
		return;
	}
	if (registrarEnCaja && (!METODOS.includes(metodo) || metodo === METODO_FIADO)) {
		establecerMensajeClub("Selecciona un método de pago válido para recibir el abono.", true);
		return;
	}
	const saldoRestante = Math.max(0, Math.round((saldoActual - abono + Number.EPSILON) * 100) / 100);
	const fecha = fechaLocal();
	const tasasGuardadas = tasasDeFecha(fecha);
	const tasaBcv = tasasGuardadas?.BCV ?? 0;
	const tasaEuro = tasasGuardadas?.EURO ?? 0;
	const tasaUsdt = tasasGuardadas?.USDT ?? 0;
	const tipoTasa = metodo === "Efectivo Euro" ? "EURO"
		: metodo === "Efectivo USDT" || metodo === "Binance Pay" ? "USDT"
			: "BCV";
	const tasaUsada = tipoTasa === "EURO" ? tasaEuro : tipoTasa === "USDT" ? tasaUsdt : tasaBcv;
	if (registrarEnCaja && METODOS_BS.includes(metodo) && tasaBcv <= 0) {
		const texto = "Guarda primero la tasa BCV de hoy para registrar en caja un abono recibido en bolívares.";
		establecerMensajeClub(texto, true);
		return;
	}
	if (registrarEnCaja &&
		(metodo === "Efectivo Euro" || metodo === "Efectivo USDT" || metodo === "Binance Pay") &&
		tasaUsada <= 0) {
		const texto = "Guarda las tasas de hoy para registrar un abono recibido en euros o USDT.";
		establecerMensajeClub(texto, true);
		return;
	}
	const montoBs = tasaBcv > 0 ? Math.round((abono * tasaBcv + Number.EPSILON) * 100) / 100 : 0;
	const montoDivisa = metodo === "Efectivo" || metodo === "Pago Móvil" || metodo === "Efectivo Bs"
		? abono
		: tasaUsada > 0 ? montoBs / tasaUsada : abono;
	const batch = writeBatch(db);
	batch.update(doc(db, "fidelidad", clienta.docId), {
		saldoPendienteUsd: increment(-abono),
		actualizadoEn: serverTimestamp(),
	});
	if (registrarEnCaja) {
		const movimientoRef = doc(collection(db, "movimientos"));
		const payload = {
			userId: usuarioActual.uid,
			tipo: "ingreso",
			concepto: `Abono de deuda — ${clienta.nombre}`,
			categoria: "Abono de deuda",
			categoriaGasto: "",
			categoriasGasto: [],
			metodo,
			montoUsd: abono,
			equivalenteUsd: abono,
			montoBs,
			montoDivisa: Number.isFinite(montoDivisa) ? montoDivisa : abono,
			divisa: DIVISAS_TASA[tipoTasa] || "USD",
			tasaUsada: Number.isFinite(tasaUsada) ? tasaUsada : 0,
			tasaBcv,
			tasaEuro,
			tasaUsdt,
			tipoTasa,
			fecha,
			esAbonoDeuda: true,
			clientaDocId: clienta.docId,
			createdAt: serverTimestamp()
		};
		batch.set(movimientoRef, payload);
	}
	try {
		await batch.commit();
		clienta.saldoPendienteUsd = saldoRestante;
		if (clientaClubActual?.docId === clienta.docId) {
			clientaClubActual.saldoPendienteUsd = saldoRestante;
			clubSaldoPendienteInput.value = saldoRestante.toFixed(2);
			actualizarEstadoDeudaFicha(clientaClubActual);
		}
		clubAbonoMontoInput.value = "";
		mostrarMensaje(registrarEnCaja
			? "✅ Abono registrado y agregado como ingreso en caja."
			: "✅ Abono aplicado al saldo pendiente.", false);
		establecerMensajeClub(registrarEnCaja
			? "Abono registrado correctamente y reflejado en caja."
			: "Abono aplicado correctamente al saldo de la clienta.");
		renderizarClientasDeuda();
		actualizarResumen();
	} catch (error) {
		console.error("No se pudo registrar el abono de la clienta.", error);
		if (pedirReconectarFirestore(error)) {
			const texto = "Firestore pausó la conexión. Recarga el panel para verificar el saldo antes de repetir el abono.";
			establecerMensajeClub(texto, true);
			mostrarMensaje(texto, true);
			return;
		}
		const code = error?.code || "sin código";
		const detail = error?.message || String(error);
		const texto = `Error de Firebase: ${code} - ${detail}`;
		establecerMensajeClub(texto, true);
		mostrarMensaje(texto, true);
		window.alert(texto);
	}
}

clubQrDescargar.addEventListener("click", () => {
	if (!clientaClubActual || clubQrDescargar.disabled) return;
	try {
		const canvas = clubQrCode.querySelector("canvas");
		const imagen = clubQrCode.querySelector("img");
		const dataUrl = canvas?.toDataURL("image/png") || imagen?.src;
		if (!dataUrl || !dataUrl.startsWith("data:image/png")) {
			throw new Error("El código QR todavía no está disponible como imagen PNG.");
		}
		const nombreSeguro = clientaClubActual.nombre
			.normalize("NFD")
			.replace(/[\u0300-\u036f]/g, "")
			.replace(/[^a-zA-Z0-9_-]+/g, "_")
			.replace(/^_+|_+$/g, "") || "Clienta";
		const enlace = document.createElement("a");
		enlace.href = dataUrl;
		enlace.download = `QR_MayNails_${nombreSeguro}.png`;
		document.body.append(enlace);
		enlace.click();
		enlace.remove();
		clubQrMensaje.textContent = "";
	} catch (error) {
		console.error("No se pudo descargar el código QR de la clienta.", error);
		clubQrMensaje.textContent = "No se pudo descargar el QR. Inténtalo de nuevo.";
	}
});

function deshabilitarControlesClub(deshabilitado) {
	clubAdminForm.querySelector("button[type='submit']").disabled = deshabilitado;
	clubGuardarPerfil.disabled = deshabilitado || !clientaClubActual;
	clubSumarVisita.disabled = deshabilitado ||
		!clientaClubActual || clientaClubActual.premioDisponible || clientaClubActual.sellos >= TOTAL_SELLOS;
	clubSumarReferida.disabled = deshabilitado || !clientaClubActual;
	clubCanjearPremio.disabled = deshabilitado ||
		!clientaClubActual || obtenerDescuentoActual(
			clientaClubActual.referidosCiclo || 0,
			clientaClubActual.sellos || 0
		) <= 0;
	clubMostrarCambioPin.disabled = deshabilitado || !clientaClubActual;
	clubCambioPinForm.querySelector("button[type='submit']").disabled = deshabilitado || !clientaClubActual;
	clubCopiarNfc.disabled = deshabilitado || !clientaClubActual;
	clubRegistrarAbonoButton.disabled = deshabilitado ||
		!clientaClubActual || clientaClubActual.saldoPendienteUsd <= 0;
}

function establecerMensajeAgenda(texto, esError = false) {
	agendaConfigMensaje.textContent = texto;
	agendaConfigMensaje.classList.toggle("es-error", esError);
}

function fechaLegible(fecha) {
	const partes = fecha.split("-");
	return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : fecha;
}

function formatearHora12h(hora24) {
	const formatearHora = (hora) => {
		const coincidencia = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hora.trim());
		if (!coincidencia) return hora;
		const horas = Number(coincidencia[1]);
		const minutos = coincidencia[2];
		const sufijo = horas < 12 ? "a. m." : "p. m.";
		const horas12 = horas % 12 || 12;
		return `${horas12}:${minutos} ${sufijo}`;
	};
	const partes = String(hora24).split(/\s*[-–—]\s*/);
	if (partes.length === 2) {
		return `${formatearHora(partes[0])} - ${formatearHora(partes[1])}`;
	}
	return formatearHora(String(hora24));
}

function horaFinCita(cita) {
	if (typeof cita.horaFin === "string" && /^\d{2}:\d{2}$/.test(cita.horaFin)) {
		return cita.horaFin;
	}
	if (typeof cita.hora !== "string" || !/^\d{2}:\d{2}$/.test(cita.hora)) {
		return "";
	}
	const duracion = Number(cita.duracionMin);
	if (!Number.isFinite(duracion) || duracion <= 0) return "";
	const [horas, minutos] = cita.hora.split(":").map(Number);
	const fin = horas * 60 + minutos + duracion;
	if (fin >= 24 * 60) return "";
	return `${String(Math.floor(fin / 60)).padStart(2, "0")}:${String(fin % 60).padStart(2, "0")}`;
}

async function cargarConfiguracionAgenda() {
	try {
		const horario = await getDoc(doc(db, "config_agenda", "horario"));
		if (horario.exists()) {
			const datos = horario.data();
			agendaConfigForm.elements.horaApertura.value = datos.horaApertura || "09:00";
			agendaConfigForm.elements.horaCierre.value = datos.horaCierre || "18:00";
			for (const dia of agendaConfigForm.querySelectorAll("[name='dias']")) {
				dia.checked = Array.isArray(datos.diasLaborables) && datos.diasLaborables.includes(Number(dia.value));
			}
		} else {
			for (const dia of agendaConfigForm.querySelectorAll("[name='dias']")) {
				dia.checked = Number(dia.value) >= 1 && Number(dia.value) <= 6;
			}
			establecerMensajeAgenda(`Horario inicial sugerido: lunes a sábado, ${formatearHora12h("09:00 - 18:00")}. Guarda para publicarlo en la agenda.`);
		}
	} catch (error) {
		console.error("No se pudo cargar la disponibilidad de la agenda.", error);
		if (pedirReconectarFirestore(error)) {
			establecerMensajeAgenda("Firestore pausó la conexión. Recarga el panel para volver a sincronizar la disponibilidad.", true);
			return;
		}
		establecerMensajeAgenda("No se pudo cargar la configuración. Revisa las reglas de Firestore.", true);
	}
}

function escucharConfigAgenda(usuario) {
	if (cancelarConfigAgenda) cancelarConfigAgenda();
	cancelarConfigAgenda = onSnapshot(configRef, (snapshot) => {
		if (!usuarioActual || usuarioActual.uid !== usuario.uid) return;
		renderizarBloqueos(snapshot.docs);
	}, (error) => {
		console.error("No se pudo escuchar la configuración de agenda en Firestore.", error);
		if (pedirReconectarFirestore(error)) {
			establecerMensajeAgenda("Firestore pausó la conexión. Recarga el panel para volver a conectarte.", true);
			return;
		}
		establecerMensajeAgenda("No se pudo actualizar la lista de bloqueos. Revisa las reglas de Firestore.", true);
	});
}

function renderizarBloqueos(documentos) {
	agendaBloqueosLista.replaceChildren();
	const bloqueos = documentos
		.filter((documento) => documento.data().tipo === "bloqueo")
		.sort((a, b) => String(a.data().fecha).localeCompare(String(b.data().fecha)));
	if (!bloqueos.length) {
		const vacio = document.createElement("li");
		vacio.textContent = "No hay bloqueos puntuales.";
		agendaBloqueosLista.append(vacio);
		return;
	}
	for (const documento of bloqueos) {
		const datos = documento.data();
		const item = document.createElement("li");
		const detalle = document.createElement("span");
		detalle.textContent = `${fechaLegible(datos.fecha)} · ${datos.diaCompleto ? "Día completo" : formatearHora12h(`${datos.horaInicio} - ${datos.horaFin}`)}`;
		const eliminar = document.createElement("button");
		eliminar.type = "button";
		eliminar.className = "caja-eliminar";
		eliminar.textContent = "Eliminar";
		eliminar.addEventListener("click", async () => {
			eliminar.disabled = true;
			try {
				await deleteDoc(doc(db, "config_agenda", documento.id));
				await cargarConfiguracionAgenda();
				establecerMensajeAgenda("Bloqueo eliminado.");
			} catch (error) {
				console.error("No se pudo eliminar el bloqueo de agenda.", error);
				if (pedirReconectarFirestore(error)) {
					establecerMensajeAgenda("Firestore pausó la conexión. Recarga el panel para verificar el bloqueo antes de repetir la acción.", true);
					eliminar.disabled = false;
					return;
				}
				establecerMensajeAgenda("No se pudo eliminar el bloqueo.", true);
				eliminar.disabled = false;
			}
		});
		item.append(detalle, eliminar);
		agendaBloqueosLista.append(item);
	}
}

agendaConfigForm.addEventListener("submit", async (evento) => {
	evento.preventDefault();
	if (!esAdministradora()) return;
	const diasLaborables = [...agendaConfigForm.querySelectorAll("[name='dias']:checked")]
		.map((dia) => Number(dia.value));
	const horaApertura = agendaConfigForm.elements.horaApertura.value;
	const horaCierre = agendaConfigForm.elements.horaCierre.value;
	if (!diasLaborables.length || !horaApertura || !horaCierre || horaApertura >= horaCierre) {
		establecerMensajeAgenda("Elige al menos un día laborable y un rango de horas válido.", true);
		return;
	}
	try {
		await setDoc(doc(db, "config_agenda", "horario"), {
			diasLaborables,
			horaApertura,
			horaCierre,
			intervaloMinutos: 30,
			actualizadoEn: serverTimestamp()
		});
		establecerMensajeAgenda("Horario guardado y publicado.");
	} catch (error) {
		console.error("No se pudo guardar el horario de agenda.", error);
		if (pedirReconectarFirestore(error)) {
			establecerMensajeAgenda("Firestore pausó la conexión. Recarga el panel para verificar el horario antes de volver a guardarlo.", true);
			return;
		}
		establecerMensajeAgenda("No se pudo guardar el horario. Revisa los permisos de Firestore.", true);
	}
});

agendaBloqueoForm.elements.diaCompleto.addEventListener("change", () => {
	const bloqueoCompleto = agendaBloqueoForm.elements.diaCompleto.checked;
	agendaBloqueoForm.elements.horaInicio.disabled = bloqueoCompleto;
	agendaBloqueoForm.elements.horaFin.disabled = bloqueoCompleto;
	agendaBloqueoForm.elements.horaInicio.required = !bloqueoCompleto;
	agendaBloqueoForm.elements.horaFin.required = !bloqueoCompleto;
});

agendaBloqueoForm.addEventListener("submit", async (evento) => {
	evento.preventDefault();
	if (!esAdministradora()) return;
	const fecha = agendaBloqueoForm.elements.fecha.value;
	const diaCompleto = agendaBloqueoForm.elements.diaCompleto.checked;
	const horaInicio = agendaBloqueoForm.elements.horaInicio.value;
	const horaFin = agendaBloqueoForm.elements.horaFin.value;
	if (!fecha || (!diaCompleto && (!horaInicio || !horaFin || horaInicio >= horaFin))) {
		establecerMensajeAgenda("Selecciona una fecha y un rango horario válido.", true);
		return;
	}
	try {
		await addDoc(configRef, {
			tipo: "bloqueo",
			fecha,
			diaCompleto,
			...(diaCompleto ? {} : { horaInicio, horaFin }),
			creadoEn: serverTimestamp()
		});
		agendaBloqueoForm.reset();
		agendaBloqueoForm.elements.horaInicio.disabled = false;
		agendaBloqueoForm.elements.horaFin.disabled = false;
		agendaBloqueoForm.elements.horaInicio.required = true;
		agendaBloqueoForm.elements.horaFin.required = true;
		await cargarConfiguracionAgenda();
		establecerMensajeAgenda("Bloqueo guardado.");
	} catch (error) {
		console.error("No se pudo guardar el bloqueo de agenda.", error);
		if (pedirReconectarFirestore(error)) {
			establecerMensajeAgenda("Firestore pausó la conexión. Recarga el panel para verificar el bloqueo antes de volver a guardarlo.", true);
			return;
		}
		establecerMensajeAgenda("No se pudo guardar el bloqueo. Revisa los permisos de Firestore.", true);
	}
});

function celdaTabla(texto) {
	const celda = document.createElement("td");
	celda.textContent = texto;
	return celda;
}

function googleCalendarUrlCita(cita, titular) {
	const duracion = Number(cita.duracionMin);
	if (!/^\d{4}-\d{2}-\d{2}$/.test(cita.fecha) ||
		typeof cita.hora !== "string" ||
		!Number.isFinite(duracion) || duracion <= 0) return "";
	const [hora, minuto] = cita.hora.split(":").map(Number);
	if (!Number.isInteger(hora) || !Number.isInteger(minuto)) return "";
	const inicio = new Date(`${cita.fecha}T00:00:00`);
	inicio.setHours(hora, minuto, 0, 0);
	const fin = new Date(inicio.getTime() + duracion * 60000);
	const formatoGoogle = (fecha) =>
		`${fecha.getFullYear()}${String(fecha.getMonth() + 1).padStart(2, "0")}${String(fecha.getDate()).padStart(2, "0")}T${String(fecha.getHours()).padStart(2, "0")}${String(fecha.getMinutes()).padStart(2, "0")}00`;
	const detalles = [
		`Clienta: ${titular.nombre || "Clienta"}`,
		`Teléfono: ${normalizarTelefonoVE(titular.telefonoNormalizado || titular.telefono)}`,
		`Servicios: ${Array.isArray(cita.servicios) ? cita.servicios.join(", ") : ""}`,
		`Duración: ${duracion} minutos`,
		`Modalidad: ${cita.modalidad === "domicilio" ? `Servicio a domicilio · ${cita.zonaDomicilio || cita.datos?.zonaDomicilio || ""}` : "En el estudio"}`,
		cita.datos?.direccionDomicilio ? `Dirección: ${cita.datos.direccionDomicilio}` : "",
		"Toda cancelación o reprogramación debe realizarse con al menos 24 horas de anticipación."
	].filter(Boolean).join("\n");
	const url = new URL("https://calendar.google.com/calendar/render");
	url.search = new URLSearchParams({
		action: "TEMPLATE",
		text: "Cita en MayNails Studio",
		dates: `${formatoGoogle(inicio)}/${formatoGoogle(fin)}`,
		ctz: "America/Caracas",
		details: detalles
	}).toString();
	return url.href;
}

function serviciosCitaParaCaja(cita) {
	const equivalencias = new Map([
		["Softgel", "Sistema Softgel"],
		["Esculpido", "Sistema Acrílico"],
		["Jellytips", "Sistema Jelly"],
		["Dual", "Sistema Dual"],
		["Laser", "Tratamiento Láser"],
		["Uñas adicional", "Uña adicional"]
	]);
	return [...new Set((Array.isArray(cita.servicios) ? cita.servicios : [])
		.map((servicio) => equivalencias.get(servicio) || servicio)
		.filter((servicio) => CATEGORIAS_SERVICIO.includes(servicio)))];
}

function prepararCobroCita(cita) {
	const titular = cita.datos?.titular || {};
	const servicios = serviciosCitaParaCaja(cita);
	seleccionarPestana("caja");
	seleccionarSubpestanaCaja("movimientos");
	form.elements.tipo.value = "ingreso";
	if (form.elements.metodo.value === METODO_FIADO) form.elements.metodo.value = "Efectivo";
	marcarFiadoInput.checked = false;
	form.elements.concepto.value = [titular.nombre || "Clienta", servicios.join(", ")].filter(Boolean).join(" — ");
	form.elements.telefono.value = titular.telefonoNormalizado || titular.telefono || "";
	marcarServiciosMovimiento(form, servicios);
	citaIngresoSelect.value = cita.id;
	actualizarCamposFiado();
	actualizarTasaSegunMetodo();
	actualizarCamposMoneda();
	document.getElementById("formulario-titulo").scrollIntoView({ behavior: "smooth", block: "start" });
	form.elements.montoUsd.focus({ preventScroll: true });
}

async function completarMovimientoDesdeCita(selector, formulario) {
	const citaId = selector.value;
	if (!citaId || !usuarioActual) return;
	try {
		const citaLocal = citasAgenda.find((cita) => cita.id === citaId) ||
			citasResumenPendientes.find((cita) => cita.id === citaId) || {};
		const datosSnapshot = await getDoc(doc(db, "citas_datos", citaId));
		if (!datosSnapshot.exists()) {
			throw new Error("No se encontraron los datos privados de la cita seleccionada.");
		}
		if (selector.value !== citaId) return;
		const cita = { ...citaLocal, id: citaId, datos: datosSnapshot.data() };
		const titular = cita.datos?.titular || {};
		const servicios = serviciosCitaParaCaja(cita);
		formulario.elements.concepto.value = [
			titular.nombre || "Clienta",
			servicios.join(", ")
		].filter(Boolean).join(" — ");
		formulario.elements.telefono.value = titular.telefonoNormalizado || titular.telefono || "";
		marcarServiciosMovimiento(formulario, servicios);
	} catch (error) {
		console.error("No se pudo completar el movimiento desde la cita seleccionada.", error);
		mostrarMensaje(error instanceof Error ? error.message : "No se pudieron leer los datos de la cita.", true);
	}
}

for (const [selector, formulario] of [
	[citaIngresoSelect, form],
	[formularioEdicion.elements.citaId, formularioEdicion]
]) {
	selector.addEventListener("change", () => {
		if (selector.value) void completarMovimientoDesdeCita(selector, formulario);
	});
}

function crearFilaCita(cita) {
	const fila = document.createElement("tr");
	const datos = cita.datos || {};
	const titular = datos.titular || {};
	const citaActiva = ["solicitada", "confirmada"].includes(String(cita.estado || "").toLowerCase());
	fila.classList.toggle("agenda-cita-activa", citaActiva);
	const modalidad = cita.modalidad || datos.modalidad || "estudio";
	const zonaDomicilio = cita.zonaDomicilio || datos.zonaDomicilio || "";
	const horaFin = horaFinCita(cita);
	const horaRango = horaFin
		? formatearHora12h(`${cita.hora} - ${horaFin}`)
		: formatearHora12h(cita.hora);
	const zonas = {
		cercana: "Zona Cercana",
		intermedia: "Zona Intermedia / Centro",
		lejana: "Zona Lejana / Este"
	};
	const modalidadCelda = document.createElement("td");
	const modalidadBadge = document.createElement("span");
	modalidadBadge.className = `agenda-modalidad-badge${modalidad === "domicilio" ? " agenda-modalidad-domicilio" : ""}`;
	modalidadBadge.textContent = modalidad === "domicilio"
		? `🏠 Domicilio · ${zonas[zonaDomicilio] || zonaDomicilio || "Zona no indicada"}`
		: "En el estudio";
	modalidadCelda.append(modalidadBadge);
	if (modalidad === "domicilio" && datos.direccionDomicilio) {
		const direccion = document.createElement("span");
		direccion.className = "agenda-direccion-domicilio";
		direccion.textContent = datos.direccionDomicilio;
		modalidadCelda.append(direccion);
	}
	const celdasDetalle = [
		["Fecha y hora", `${fechaLegible(cita.fecha)} · ${horaRango}`],
		["Clienta", titular.nombre || "Clienta"],
		["Servicios", Array.isArray(cita.servicios) ? [...new Set(cita.servicios)].join(", ") : "—"],
		["Modalidad / dirección", modalidadCelda],
		["Duración", `${cita.duracionMin || 0} min${Number(cita.participantes) > 1 ? ` · ${cita.participantes} personas` : ""}`]
	];
	for (const [etiqueta, contenido] of celdasDetalle) {
		const celda = contenido instanceof HTMLElement ? contenido : celdaTabla(contenido);
		celda.dataset.label = etiqueta;
		fila.append(celda);
	}
	const estadoCelda = document.createElement("td");
	estadoCelda.dataset.label = "Estado";
	const estado = document.createElement("select");
	estado.setAttribute("aria-label", `Estado de la cita de ${titular.nombre || "clienta"} del ${fechaLegible(cita.fecha)}`);
	for (const [valor, etiqueta] of [
		["solicitada", "Solicitada"],
		["confirmada", "Confirmada"],
		["atendida", "Atendida"],
		["cancelada", "Cancelada"]
	]) estado.add(new Option(etiqueta, valor));
	estado.value = cita.estado;
	estadoCelda.append(estado);
	const accionCelda = document.createElement("td");
	accionCelda.dataset.label = "Acción";
	if (citaActiva) {
		const cobrar = document.createElement("button");
		cobrar.type = "button";
		cobrar.className = "caja-exportar agenda-cobrar";
		cobrar.textContent = "Cobrar";
		cobrar.addEventListener("click", () => prepararCobroCita(cita));
		accionCelda.append(cobrar);
	}
	const urlGoogleCalendar = googleCalendarUrlCita(cita, titular);
	if (urlGoogleCalendar) {
		const googleCalendar = document.createElement("a");
		googleCalendar.className = "caja-exportar";
		googleCalendar.href = urlGoogleCalendar;
		googleCalendar.target = "_blank";
		googleCalendar.rel = "noopener";
		googleCalendar.textContent = "Google Calendar";
		accionCelda.append(googleCalendar);
	}
	const telefonoClienta = normalizarTelefonoVE(titular.telefonoNormalizado || titular.telefono);
	if (telefonoClienta) {
		const resumenWhatsApp = [
			cita.estado === "confirmada"
				? `Hola ${titular.nombre || ""}, te confirmamos tu cita en MayNails Studio para el ${fechaLegible(cita.fecha)}, de ${horaRango}.`
				: `Hola ${titular.nombre || ""}, recibimos tu solicitud de cita en MayNails Studio para el ${fechaLegible(cita.fecha)}, de ${horaRango}.`,
			`Servicios: ${Array.isArray(cita.servicios) ? cita.servicios.join(", ") : "por confirmar"}.`,
			`Modalidad: ${modalidad === "domicilio" ? `Servicio a domicilio · ${zonas[zonaDomicilio] || zonaDomicilio}` : "En el estudio"}.`,
			modalidad === "domicilio" && datos.direccionDomicilio ? `Dirección: ${datos.direccionDomicilio}.` : "",
			"Toda cancelación o reprogramación debe realizarse con al menos 24 horas de anticipación para poder liberar ese espacio para otra persona."
		].filter(Boolean).join("\n");
		const whatsapp = document.createElement("a");
		whatsapp.className = "caja-exportar";
		whatsapp.href = `https://wa.me/${telefonoClienta.replace(/\D/g, "")}?text=${encodeURIComponent(resumenWhatsApp)}`;
		whatsapp.target = "_blank";
		whatsapp.rel = "noopener";
		whatsapp.textContent = "WhatsApp";
		accionCelda.append(whatsapp);
	}
	const clientaExistente = clientas.find((clienta) =>
		telefonoClienta &&
		normalizarTelefonoVE(clienta.telefonoNormalizado || clienta.telefono) === telefonoClienta
	);
	if (clientaExistente) {
		const abrirFicha = document.createElement("button");
		abrirFicha.type = "button";
		abrirFicha.className = "caja-exportar";
		abrirFicha.textContent = "Abrir ficha";
		abrirFicha.addEventListener("click", () => {
			seleccionarPestana("club");
			abrirFichaClienta(clientaExistente);
		});
		accionCelda.append(abrirFicha);
	}
	const guardar = document.createElement("button");
	guardar.type = "button";
	guardar.className = "caja-exportar";
	guardar.textContent = "Guardar";
	guardar.disabled = estado.value === cita.estado;
	estado.addEventListener("change", () => {
		guardar.disabled = estado.value === cita.estado;
	});
	guardar.addEventListener("click", async () => {
		const sesion = validarSesionAdmin();
		if (!sesion.ok) {
			citasAdminMensaje.textContent = sesion.mensaje;
			citasAdminMensaje.classList.add("es-error");
			return;
		}
		if (estado.value === "atendida") {
			abrirModalEvidenciaCita(cita);
			return;
		}
		guardar.disabled = true;
		mensajeCitaPersistente = "";
		try {
			await cambiarEstadoCita(cita, estado.value);
			citasAdminMensaje.textContent = "Estado actualizado.";
			citasAdminMensaje.classList.remove("es-error");
		} catch (error) {
			console.error("No se pudo cambiar el estado de la cita.", error);
			if (pedirReconectarFirestore(error)) {
				citasAdminMensaje.textContent = "Firestore pausó la conexión. Recarga el panel para verificar el estado de la cita antes de volver a intentarlo.";
				citasAdminMensaje.classList.add("es-error");
				guardar.disabled = false;
				return;
			}
			citasAdminMensaje.textContent = mensajePermisoDenegadoCita(error, "actualizar la cita");
			citasAdminMensaje.classList.add("es-error");
			guardar.disabled = false;
		}
	});
	if (cita.estado === "solicitada" || cita.estado === "confirmada") {
		const atendida = document.createElement("button");
		atendida.type = "button";
		atendida.className = "caja-exportar agenda-atendida-rapida";
		atendida.textContent = "✓ Atendida";
		atendida.addEventListener("click", () => {
			abrirModalEvidenciaCita(cita);
		});
		accionCelda.append(atendida);
	}
	const eliminar = document.createElement("button");
	eliminar.type = "button";
	eliminar.className = "caja-cita-eliminar";
	eliminar.textContent = "Eliminar";
	eliminar.setAttribute("aria-label", `Eliminar cita de ${titular.nombre || "clienta"} del ${fechaLegible(cita.fecha)} a las ${horaRango}`);
	eliminar.addEventListener("click", async () => {
		eliminar.disabled = true;
		try {
			const eliminada = await eliminarCita(cita);
			if (!eliminada) eliminar.disabled = false;
		} catch (error) {
			console.error("No se pudo eliminar la cita.", error);
			if (pedirReconectarFirestore(error)) {
				mensajeCitaPersistente = "";
				citasAdminMensaje.textContent = "Firestore pausó la conexión. Recarga el panel para verificar si la cita se eliminó.";
				citasAdminMensaje.classList.add("es-error");
				eliminar.disabled = false;
				return;
			}
			mensajeCitaPersistente = "";
			citasAdminMensaje.textContent = mensajePermisoDenegadoCita(error, "eliminar la cita");
			citasAdminMensaje.classList.add("es-error");
			eliminar.disabled = false;
		}
	});
	accionCelda.append(guardar, eliminar);
	fila.append(estadoCelda, accionCelda);
	return fila;
}

function renderizarCitas() {
	const ordenadas = [...citasAgenda].sort((a, b) =>
		a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora)
	);

	// Separar citas activas (solicitada, confirmada) de anteriores o canceladas (atendida, cancelada o pasadas no activas)
	const hoy = fechaLocal();
	const citasActivas = ordenadas.filter((cita) => {
		const estado = String(cita.estado || "").trim().toLowerCase();
		return estado === "solicitada" || estado === "confirmada";
	});
	const citasArchivadas = ordenadas.filter((cita) => {
		const estado = String(cita.estado || "").trim().toLowerCase();
		if (estado === "solicitada" || estado === "confirmada") return false;
		return estado === "atendida" || estado === "cancelada" || (typeof cita.fecha === "string" && cita.fecha < hoy);
	});

	agendaCitasLista.replaceChildren();
	agendaCitasVacio.hidden = citasActivas.length > 0;
	for (const cita of citasActivas) {
		agendaCitasLista.append(crearFilaCita(cita));
	}
	if (contCitasActivas) {
		contCitasActivas.textContent = String(citasActivas.length);
	}

	if (agendaCitasArchivadasLista) {
		agendaCitasArchivadasLista.replaceChildren();
		if (agendaCitasArchivadasVacio) {
			agendaCitasArchivadasVacio.hidden = citasArchivadas.length > 0;
		}
		for (const cita of citasArchivadas) {
			agendaCitasArchivadasLista.append(crearFilaCita(cita));
		}
	}
	if (toggleCitasArchivadas) {
		toggleCitasArchivadas.textContent = citasArchivadasAbiertas
			? "Ocultar citas anteriores o canceladas"
			: `Ver citas anteriores o canceladas (${citasArchivadas.length})`;
	}

	actualizarContadoresRapidos();
}

async function eliminarCita(cita) {
	const sesion = validarSesionAdmin();
	if (!sesion.ok) throw new Error(sesion.mensaje);
	const titular = cita.datos?.titular || {};
	const nombre = titular.nombre || "Clienta";
	const horaFin = horaFinCita(cita);
	const fechaHora = `${fechaLegible(cita.fecha)} ${horaFin ? formatearHora12h(`${cita.hora} - ${horaFin}`) : formatearHora12h(cita.hora)}`;
	if (!window.confirm(`¿Seguro que deseas eliminar definitivamente esta cita de ${nombre} (${fechaHora})?`)) {
		return false;
	}

	const ocupacionIds = [...new Set(Array.isArray(cita.ocupacionIds) ? cita.ocupacionIds : [])];
	if (ocupacionIds.some((id) => typeof id !== "string" || !id || id.includes("/"))) {
		throw new Error("La cita contiene identificadores de horario inválidos; no se eliminó ningún documento.");
	}
	const batch = writeBatch(db);
	batch.delete(doc(db, "citas", cita.id));
	batch.delete(doc(db, "citas_datos", cita.id));
	for (const ocupacionId of ocupacionIds) {
		batch.delete(doc(db, "agenda_ocupacion", ocupacionId));
	}
	await batch.commit();

	citasAgenda = citasAgenda.filter((item) => item.id !== cita.id);
	renderizarCitas();
	mensajeCitaPersistente = "✅ Cita eliminada correctamente y horario liberado";
	citasAdminMensaje.textContent = mensajeCitaPersistente;
	citasAdminMensaje.classList.remove("es-error");
	return true;
}

function incrementarHistorial(datos, titular, referidaPor = "") {
	const sellosActuales = Math.min(TOTAL_SELLOS, Math.max(0, Math.floor(Number(datos.sellos ?? datos.visitas ?? 0))));
	const nuevoSello = Math.min(TOTAL_SELLOS, sellosActuales + 1);
	const totalHistorico = Number.isFinite(Number(datos.totalVisitasHistoricas))
		? Number(datos.totalVisitasHistoricas)
		: Number(datos.visitas ?? datos.sellos ?? 0);
	return {
		nombre: titular.nombre,
		telefono: normalizarTelefonoVE(titular.telefono),
		telefonoNormalizado: normalizarTelefonoVE(titular.telefono),
		...(datos.pin || titular.pin ? { pin: datos.pin || titular.pin } : {}),
		sellos: nuevoSello,
		visitas: nuevoSello,
		totalVisitasHistoricas: Math.max(0, Math.floor(totalHistorico)) + 1,
		ultimaVisita: serverTimestamp(),
		premioDisponible: datos.premioDisponible === true || nuevoSello >= TOTAL_SELLOS,
		...(referidaPor && !datos.referidaPor ? { referidaPor } : {}),
		actualizadoEn: serverTimestamp()
	};
}

async function cambiarEstadoCita(cita, nuevoEstado, evidencia = null, movimientoVinculado = null) {
	const sesion = validarSesionAdmin();
	if (!sesion.ok) throw new Error(sesion.mensaje);
	const citaRef = doc(db, "citas", cita.id);
	const datosCitaRef = doc(db, "citas_datos", cita.id);
	const datosReserva = cita.datos;
	if (!datosReserva?.titular?.telefono) throw new Error("La cita no tiene los datos de su clienta titular.");

	const titular = datosReserva.titular;
	const referidas = Array.isArray(datosReserva.referidas) ? datosReserva.referidas : [];
	const phones = [...new Set([titular, ...referidas]
		.map((persona) => normalizarTelefonoVE(persona.telefonoNormalizado || persona.telefono))
		.filter(Boolean))];
	if (!normalizarTelefonoVE(titular.telefonoNormalizado || titular.telefono) ||
		referidas.some((persona) => persona.telefono && !normalizarTelefonoVE(persona.telefonoNormalizado || persona.telefono))) {
		throw new Error("La cita contiene un teléfono venezolano incompleto o inválido; corrige sus datos antes de cambiar el estado.");
	}
	if (referidas.some((persona) =>
		persona.telefono &&
		normalizarTelefonoVE(persona.telefonoNormalizado || persona.telefono) ===
			normalizarTelefonoVE(titular.telefonoNormalizado || titular.telefono))) {
		throw new Error("La clienta titular no puede figurar también como su propia referida.");
	}

	const perfiles = new Map();
	await Promise.all(phones.map(async (telefono) => {
		const encontrados = await buscarFichasPorTelefono(telefono);
		if (encontrados.length > 1) throw new Error(`Hay varias fichas de fidelidad para el teléfono ${telefono}. Corrige el duplicado.`);
		if (encontrados.length === 1) {
			perfiles.set(telefono, { ref: doc(db, "fidelidad", encontrados[0].docId) });
		} else {
			const pin = generarPin();
			perfiles.set(telefono, { ref: doc(db, "fidelidad", `${telefono}_${pin}`), pin });
		}
	}));
	const referidasSinTelefono = referidas
		.filter((persona) => !persona.telefono)
		.map((persona, indice) => ({
			persona,
			ref: doc(db, "fidelidad", `no-tel-${Date.now()}-${indice}-${crypto.randomUUID()}`)
		}));
	const idsOcupacion = Array.isArray(cita.ocupacionIds) ? cita.ocupacionIds : [];
	const ocupacionRefs = idsOcupacion.map((id) => doc(db, "agenda_ocupacion", id));
	const movimientoRef = movimientoVinculado?.id
		? doc(db, "movimientos", movimientoVinculado.id)
		: movimientoVinculado
			? doc(collection(db, "movimientos"))
			: null;

	await runTransaction(db, async (transaccion) => {
		const reservaSnapshot = await transaccion.get(citaRef);
		const datosSnapshot = await transaccion.get(datosCitaRef);
		if (!reservaSnapshot.exists() || !datosSnapshot.exists()) throw new Error("No se encontraron todos los datos de esta cita.");
		const estadoAnterior = reservaSnapshot.data().estado;
		if (estadoAnterior === "atendida") {
			throw new Error("Esta cita ya fue atendida; no se puede volver a registrar para evitar visitas duplicadas.");
		}
		const perfilSnapshots = new Map();
		for (const [telefono, perfil] of perfiles) {
			perfilSnapshots.set(telefono, await transaccion.get(perfil.ref));
		}
		const sinTelefonoSnapshots = [];
		for (const referida of referidasSinTelefono) {
			sinTelefonoSnapshots.push(await transaccion.get(referida.ref));
		}
		const ocupacionSnapshots = [];
		if (nuevoEstado === "cancelada" || estadoAnterior === "cancelada") {
			for (const ref of ocupacionRefs) ocupacionSnapshots.push(await transaccion.get(ref));
		}

		if (nuevoEstado === "atendida") {
			if (estadoAnterior === "cancelada") throw new Error("Una cita cancelada debe reactivarse antes de marcarse como atendida.");
			const titularTelefono = normalizarTelefonoVE(titular.telefonoNormalizado || titular.telefono);
			const perfilTitular = perfiles.get(titularTelefono);
			const snapshotTitular = perfilSnapshots.get(titularTelefono);
			const datosTitular = snapshotTitular.exists() ? snapshotTitular.data() : {};

			let referidasNuevas = 0;
			for (const referida of referidas) {
				const telefono = normalizarTelefonoVE(referida.telefonoNormalizado || referida.telefono);
				if (telefono) {
					if (telefono === titularTelefono) continue;
					const perfil = perfiles.get(telefono);
					const snapshot = perfilSnapshots.get(telefono);
					const datos = snapshot.exists() ? snapshot.data() : {};
					const esNuevaReferida = !snapshot.exists() || !datos.referidaPor;
					if (esNuevaReferida) referidasNuevas += 1;
					transaccion.set(perfil.ref, {
						...(snapshot.exists() ? {} : {
							categoriaClienta: "Clienta Nueva",
							notaTarifa: "",
							referidosCiclo: 0,
							creadoEn: serverTimestamp()
						}),
						...incrementarHistorial({ ...datos, pin: datos.pin || perfil.pin }, referida, titularTelefono),
						...(snapshot.exists() && !perfil.ref.id.startsWith("+58")
							? { telefono: perfil.ref.id.split("_")[0], telefonoNormalizado: telefono }
							: {})
					}, { merge: true });
				}
			}
			for (let indice = 0; indice < referidasSinTelefono.length; indice += 1) {
				const referida = referidasSinTelefono[indice];
				if (sinTelefonoSnapshots[indice].exists()) throw new Error("Se produjo una colisión al guardar el registro sin teléfono. Inténtalo otra vez.");
				transaccion.set(referida.ref, {
					nombre: referida.persona.nombre,
					telefono: "",
					sinTelefono: true,
					referidaPor: titularTelefono,
					sellos: 1,
					visitas: 1,
					totalVisitasHistoricas: 1,
					ultimaVisita: serverTimestamp(),
					premioDisponible: false,
					creadoEn: serverTimestamp(),
					actualizadoEn: serverTimestamp()
				});
				referidasNuevas += 1;
			}
			const referidosCiclo = Math.min(2, Math.max(0, Math.floor(Number(datosTitular.referidosCiclo ?? datosTitular.referidosConfirmados) || 0)));
			transaccion.set(perfilTitular.ref, {
				...(snapshotTitular.exists() ? {} : {
					categoriaClienta: "Clienta Nueva",
					notaTarifa: "",
					creadoEn: serverTimestamp()
				}),
				...incrementarHistorial({ ...datosTitular, pin: datosTitular.pin || perfilTitular.pin }, titular),
				...(snapshotTitular.exists() && !perfilTitular.ref.id.startsWith("+58")
					? { telefono: perfilTitular.ref.id.split("_")[0], telefonoNormalizado: titularTelefono }
					: {}),
				referidosCiclo: Math.min(2, referidosCiclo + referidasNuevas)
			}, { merge: true });
			transaccion.set(datosCitaRef, {
				disenoAplicado: typeof evidencia?.disenoAplicado === "string" ? evidencia.disenoAplicado.trim() : "",
				fotoEvidenciaBase64: typeof evidencia?.fotoEvidenciaBase64 === "string" ? evidencia.fotoEvidenciaBase64 : ""
			}, { merge: true });
			transaccion.update(citaRef, { estado: nuevoEstado, atendidaEn: serverTimestamp(), actualizadaEn: serverTimestamp() });
			if (movimientoVinculado && movimientoRef) {
				if (movimientoVinculado.id) transaccion.update(movimientoRef, movimientoVinculado.datos);
				else transaccion.set(movimientoRef, movimientoVinculado.datos);
			}
		} else if (nuevoEstado === "cancelada") {
			for (let indice = 0; indice < ocupacionRefs.length; indice += 1) {
				if (ocupacionSnapshots[indice].exists()) transaccion.delete(ocupacionRefs[indice]);
			}
			transaccion.update(citaRef, { estado: nuevoEstado, actualizadaEn: serverTimestamp() });
		} else {
			if (estadoAnterior === "cancelada") {
				for (const ocupacion of ocupacionSnapshots) {
					if (ocupacion.exists() && ocupacion.data().citaId !== cita.id) {
						throw new Error("El horario fue reservado por otra clienta mientras esta cita estaba cancelada.");
					}
				}
				for (let indice = 0; indice < ocupacionRefs.length; indice += 1) {
					const minutosInicio = Number(cita.hora.slice(0, 2)) * 60 + Number(cita.hora.slice(3, 5)) + indice * 30;
					const horaOcupada = `${String(Math.floor(minutosInicio / 60)).padStart(2, "0")}:${String(minutosInicio % 60).padStart(2, "0")}`;
					const minutosFin = minutosInicio + 30;
					const horaFinOcupada = `${String(Math.floor(minutosFin / 60)).padStart(2, "0")}:${String(minutosFin % 60).padStart(2, "0")}`;
					transaccion.set(ocupacionRefs[indice], {
						citaId: cita.id,
						fecha: cita.fecha,
						hora: horaOcupada,
						horaFin: horaFinOcupada
					});
				}
			}
			transaccion.update(citaRef, { estado: nuevoEstado, actualizadaEn: serverTimestamp() });
		}
	});
}

function escucharResumenCitas(usuario) {
	if (cancelarResumenCitas) cancelarResumenCitas();
	const consulta = query(citasRef, where("estado", "in", ["solicitada", "confirmada"]));
	cancelarResumenCitas = onSnapshot(consulta, (snapshot) => {
		if (!usuarioActual || usuarioActual.uid !== usuario.uid || citasAgendaCargadas) return;
		citasResumenPendientes = snapshot.docs.map((documento) => ({
			...documento.data(),
			id: documento.id
		}));
		actualizarSelectoresCita();
		actualizarContadoresRapidos();
	}, (error) => {
		console.error("No se pudo cargar el resumen de citas pendientes.", error);
		citasAdminMensaje.textContent = "No se pudo cargar el resumen de citas pendientes.";
		citasAdminMensaje.classList.add("es-error");
	});
}

function actualizarCitaLocalAtendida(citaId) {
	citasAgenda = citasAgenda.map((cita) => cita.id === citaId
		? { ...cita, estado: "atendida", atendidaEn: new Date() }
		: cita);
	citasResumenPendientes = citasResumenPendientes.filter((cita) => cita.id !== citaId);
	actualizarSelectoresCita();
	actualizarContadoresRapidos();
	if (citasAgendaCargadas) renderizarCitas();
}

function escucharCitas(usuario) {
	if (cancelarCitas) cancelarCitas();
	if (cancelarResumenCitas) {
		cancelarResumenCitas();
		cancelarResumenCitas = null;
	}
	citasAgendaCargadas = true;
	citasAdminMensaje.textContent = "Cargando citas…";
	cancelarCitas = onSnapshot(citasRef, async (snapshot) => {
		if (!usuarioActual || usuarioActual.uid !== usuario.uid) return;
		try {
			const cargadas = await Promise.all(snapshot.docs.map(async (documento) => {
				const datos = documento.data();
				const privado = await getDoc(doc(db, "citas_datos", documento.id));
				return { ...datos, id: documento.id, datos: privado.exists() ? privado.data() : null };
			}));
			if (!usuarioActual || usuarioActual.uid !== usuario.uid) return;
			citasAgenda = cargadas;
			citasResumenPendientes = cargadas.filter((cita) =>
				["solicitada", "confirmada"].includes(String(cita.estado || "").toLowerCase())
			);
			actualizarSelectoresCita();
			renderizarCitas();
			renderizarHistorialGarantias();
			citasAdminMensaje.textContent = mensajeCitaPersistente;
			actualizarContadoresRapidos();
			if (modulosCargados.estadisticas) await cargarEstadisticasAgenda(citasAgenda);
		} catch (error) {
			console.error("No se pudieron cargar los datos de agenda.", error);
			if (pedirReconectarFirestore(error)) {
				citasAdminMensaje.textContent = "Firestore pausó la conexión. Recarga el panel para volver a consultar las citas.";
				citasAdminMensaje.classList.add("es-error");
				return;
			}
			citasAdminMensaje.textContent = "No se pudieron cargar las citas y sus datos privados.";
			citasAdminMensaje.classList.add("es-error");
		}
	}, (error) => {
		console.error("No se pudieron consultar las citas.", error);
		if (pedirReconectarFirestore(error)) {
			citasAdminMensaje.textContent = "Firestore pausó la conexión. Recarga el panel para volver a consultar las citas.";
			citasAdminMensaje.classList.add("es-error");
			return;
		}
		citasAdminMensaje.textContent = "No se pudieron cargar las citas. Revisa las reglas de Firestore.";
		citasAdminMensaje.classList.add("es-error");
	});
}

async function cargarEstadisticasAgenda(citas = citasAgenda) {
	try {
		const [perfilesSnapshot] = await Promise.all([getDocs(fidelidadRef)]);
		const perfiles = perfilesSnapshot.docs.map((documento) => ({
			...documento.data(),
			id: documento.id,
			nombre: typeof documento.data().nombre === "string" && documento.data().nombre.trim()
				? documento.data().nombre.trim()
				: "Clienta sin nombre",
			telefono: typeof documento.data().telefono === "string" ? documento.data().telefono : ""
		}));
		const unicas = new Set(perfiles.map((perfil) => perfil.telefono || perfil.id));
		const referidas = perfiles.filter((perfil) => perfil.sinTelefono === true || Boolean(perfil.referidaPor));
		const mesActual = fechaLocal().slice(0, 7);
		const atendidasMes = citas.filter((cita) =>
			cita.estado === "atendida" && typeof cita.fecha === "string" && cita.fecha.startsWith(mesActual)
		).length;
		document.getElementById("metric-clientas-unicas").textContent = String(unicas.size);
		document.getElementById("metric-citas-mes").textContent = String(atendidasMes);
		document.getElementById("metric-clientas-referidas").textContent = String(referidas.length);

		const top = perfiles
			.map((perfil) => ({
				nombre: perfil.nombre,
				total: Math.max(0, Number(perfil.totalVisitasHistoricas) || Number(perfil.visitas ?? perfil.sellos ?? 0)),
				ultima: perfil.ultimaVisita
			}))
			.sort((a, b) => b.total - a.total || timestampMs(b.ultima) - timestampMs(a.ultima))
			.slice(0, 5);
		const topLista = document.getElementById("agenda-top-clientas");
		topLista.replaceChildren();
		for (const perfil of top) {
			const item = document.createElement("li");
			const fecha = perfil.ultima && typeof perfil.ultima.toDate === "function"
				? perfil.ultima.toDate().toLocaleDateString("es-VE")
				: "Sin visitas";
			item.textContent = `${perfil.nombre} · ${perfil.total} atenciones · última visita: ${fecha}`;
			topLista.append(item);
		}

		const distribucion = new Map();
		for (const cita of citas.filter((item) => item.estado === "atendida")) {
			for (const servicio of Array.isArray(cita.servicios) ? cita.servicios : []) {
				distribucion.set(servicio, (distribucion.get(servicio) || 0) + 1);
			}
		}
		const distribucionLista = document.getElementById("agenda-distribucion-servicios");
		distribucionLista.replaceChildren();
		for (const [servicio, total] of [...distribucion.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
			const item = document.createElement("li");
			item.textContent = `${servicio}: ${total}`;
			distribucionLista.append(item);
		}
		if (!top.length) {
			const item = document.createElement("li");
			item.textContent = "Todavía no hay atenciones registradas.";
			topLista.append(item);
		}
		if (!distribucion.size) {
			const item = document.createElement("li");
			item.textContent = "Todavía no hay servicios atendidos.";
			distribucionLista.append(item);
		}
		agendaEstadisticasMensaje.textContent = `Actualizado desde ${perfiles.length} fichas de fidelidad y ${citas.length} citas.`;
		agendaEstadisticasMensaje.classList.remove("es-error");
		if (toggleEstadisticasAgenda) {
			toggleEstadisticasAgenda.textContent = estadisticasAgendaAbiertas
				? "Ocultar estadísticas"
				: "Mostrar estadísticas detalladas (4 métricas)";
		}
		actualizarContadoresRapidos();
	} catch (error) {
		console.error("No se pudieron calcular las estadísticas de agenda.", error);
		agendaEstadisticasMensaje.textContent = "No se pudieron cargar las estadísticas desde Firestore.";
		agendaEstadisticasMensaje.classList.add("es-error");
	}
}

function abrirFichaClienta(clienta) {
	clientaClubActual = clienta;
	clubTelefonoInput.value = clienta.telefono;
	clubNombreInput.value = clienta.nombre;
	clubCategoriaInput.value = clienta.categoriaClienta;
	clubNotaInput.value = clienta.notaTarifa;
	clubReferidaPorInput.value = "";
	clubGuardarPerfil.hidden = false;
	clubSugerencias.hidden = true;
	renderizarTarjetaClub(clienta);
	clubTarjeta.scrollIntoView({ behavior: "smooth", block: "start" });
}

function actualizarSugerenciasClientas(campo) {
	const texto = campo.value.trim();
	const digitos = texto.replace(/\D/g, "");
	const termino = texto.toLocaleLowerCase("es");
	if (texto.length < 2) {
		clubSugerencias.replaceChildren();
		clubSugerencias.hidden = true;
		return;
	}
	establecerClientasListadoAbierto(true);
	const coincidencias = clientas.filter((clienta) => {
		const telefono = normalizarTelefonoVE(clienta.telefonoNormalizado || clienta.telefono);
		const digitosTelefono = telefono.replace(/\D/g, "");
		return clienta.nombre.toLocaleLowerCase("es").includes(termino) ||
			(digitos.length >= 2 && digitosTelefono.includes(digitos));
	}).slice(0, 8);
	clubSugerencias.replaceChildren();
	for (const clienta of coincidencias) {
		const boton = document.createElement("button");
		boton.type = "button";
		boton.className = "club-sugerencia";
		boton.setAttribute("role", "option");
		const nombre = document.createElement("strong");
		nombre.textContent = clienta.nombre;
		const detalle = document.createElement("small");
		detalle.textContent = `${clienta.telefono || "Sin teléfono"} · ${clienta.categoriaClienta}${clienta.saldoPendienteUsd > 0 ? ` · Debe ${formatoDinero.format(clienta.saldoPendienteUsd)}` : " · Al día"}`;
		boton.append(nombre, detalle);
		boton.addEventListener("mousedown", (evento) => evento.preventDefault());
		boton.addEventListener("click", () => abrirFichaClienta(clienta));
		clubSugerencias.append(boton);
	}
	clubSugerencias.hidden = coincidencias.length === 0;
}

for (const campo of [clubTelefonoInput, clubNombreInput]) {
	campo.addEventListener("input", () => actualizarSugerenciasClientas(campo));
	campo.addEventListener("focus", () => actualizarSugerenciasClientas(campo));
	campo.addEventListener("blur", () => {
		window.setTimeout(() => {
			if (!clubSugerencias.matches(":hover")) clubSugerencias.hidden = true;
		}, 150);
	});
}
for (const campo of [clubTelefonoInput, clubReferidaPorInput]) {
	campo.addEventListener("blur", () => {
		const telefono = normalizarTelefonoVE(campo.value);
		if (telefono) campo.value = telefono;
	});
}

clubAdminForm.addEventListener("submit", async (evento) => {
	evento.preventDefault();
	if (!esAdministradora() || clubEnCurso) return;
	const telefono = normalizarTelefonoVE(clubTelefonoInput.value);
	const nombre = clubNombreInput.value.trim();
	const telefonoReferidora = normalizarTelefonoVE(clubReferidaPorInput.value);
	if (!telefonoValido(telefono)) {
		establecerMensajeClub("Ingresa un teléfono venezolano válido: 10 dígitos, 0 + 10 dígitos o +58 + 10 dígitos.", true);
		return;
	}
	if (clubReferidaPorInput.value.trim() && !telefonoValido(telefonoReferidora)) {
		establecerMensajeClub("El teléfono de quien invita no es válido. Usa 10 dígitos locales o el formato +58.", true);
		return;
	}
	if (telefonoReferidora && telefonoReferidora === telefono) {
		establecerMensajeClub("La clienta no puede indicarse a sí misma como referidora.", true);
		return;
	}
	clubTelefonoInput.value = telefono;
	clubReferidaPorInput.value = telefonoReferidora;
	clientaClubActual = null;
	clubTarjeta.hidden = true;
	clubGuardarPerfil.hidden = true;
	clubEnCurso = true;
	deshabilitarControlesClub(true);
	establecerMensajeClub("Buscando clienta…");
	try {
		const fichasExistentes = await buscarFichasPorTelefono(telefono);
		if (fichasExistentes.length > 1) {
			establecerMensajeClub("Ya existen varias fichas para ese teléfono. Elige la ficha correcta en las sugerencias y corrige los duplicados.", true);
			clubSugerencias.hidden = false;
			return;
		}
		if (fichasExistentes.length === 1) {
			const clienta = fichasExistentes[0];
			abrirFichaClienta(clienta);
			establecerMensajeClub("Tarjeta encontrada.");
			return;
		}
		if (!nombre) {
			establecerMensajeClub("Clienta no encontrada. Escribe su nombre para registrar una tarjeta nueva.");
			return;
		}

		let referidora = null;
		if (telefonoReferidora) {
			const fichasReferidora = await buscarFichasPorTelefono(telefonoReferidora);
			if (fichasReferidora.length === 0) {
				throw new Error("No se encontró una tarjeta registrada con el teléfono de quien invita.");
			}
			if (fichasReferidora.length > 1) {
				throw new Error("Hay más de una tarjeta con el teléfono de quien invita. Corrige el duplicado en Firestore.");
			}
			referidora = doc(db, "fidelidad", fichasReferidora[0].docId);
		}

		let clientaNueva = null;
		for (let intento = 0; intento < 10; intento += 1) {
			const pin = generarPin();
			const ref = doc(db, "fidelidad", `${telefono}_${pin}`);
			try {
				const datosClientaNueva = {
					telefono,
					telefonoNormalizado: telefono,
					pin,
					nombre,
					categoriaClienta: CATEGORIAS_CLIENTA.includes(clubCategoriaInput.value) ? clubCategoriaInput.value : "Clienta Nueva",
					notaTarifa: clubNotaInput.value.trim(),
					referidosCiclo: 0,
					...(telefonoReferidora ? { referidaPor: telefonoReferidora } : {}),
					sellos: 0,
					visitas: 0,
					saldoPendienteUsd: 0,
					detalleDeuda: "",
					fechaDeuda: "",
					ultimaVisita: null,
					premioDisponible: false,
					creadoEn: serverTimestamp(),
					actualizadoEn: serverTimestamp()
				};
				const infoReferidora = await runTransaction(db, async (transaccion) => {
					const existente = await transaccion.get(ref);
					if (existente.exists()) throw new Error("El PIN ya existe.");
					let invitadora = { nombre: "", bonoActivo: false, referidosCiclo: 0 };
					if (referidora) {
						const actualReferidora = await transaccion.get(referidora);
						if (!actualReferidora.exists() ||
							normalizarTelefonoVE(actualReferidora.data().telefonoNormalizado || actualReferidora.data().telefono) !== telefonoReferidora) {
							throw new Error("La tarjeta de quien invita ya no está disponible.");
						}
						const datosReferidora = actualReferidora.data();
						const referidosCiclo = Number.isFinite(Number(datosReferidora.referidosCiclo ?? datosReferidora.referidosConfirmados))
							? Math.min(2, Math.max(0, Math.floor(Number(datosReferidora.referidosCiclo ?? datosReferidora.referidosConfirmados))))
							: 0;
						const referidosActualizados = Math.min(2, referidosCiclo + 1);
						if (referidosCiclo < 2) {
							transaccion.update(referidora, {
								referidosCiclo: referidosActualizados,
								actualizadoEn: serverTimestamp()
							});
						}
						invitadora = {
							nombre: typeof datosReferidora.nombre === "string" ? datosReferidora.nombre : telefonoReferidora,
							bonoActivo: referidosCiclo >= 2,
							referidosCiclo: referidosActualizados
						};
					}
					transaccion.set(ref, datosClientaNueva);
					return invitadora;
				});
				clientaNueva = {
					...datosClientaNueva,
					docId: ref.id,
					referidaPor: telefonoReferidora
				};
				clientaNueva.nombreReferidora = infoReferidora.nombre;
				clientaNueva.bonoReferidoraActivo = infoReferidora.bonoActivo;
				clientaNueva.referidosCicloReferidora = infoReferidora.referidosCiclo;
				break;
			} catch (error) {
				if (error.message !== "El PIN ya existe.") throw error;
			}
		}
		if (!clientaNueva) throw new Error("No se pudo generar un PIN único. Inténtalo otra vez.");
		clubGuardarPerfil.hidden = false;
		clubReferidaPorInput.value = "";
		establecerMensajeClub(clientaNueva.nombreReferidora
			? clientaNueva.bonoReferidoraActivo
				? `Clienta registrada como referida de ${clientaNueva.nombreReferidora}. La invitadora ya tiene el bono +5% activo para usar en sus citas; con el premio base alcanzará 20%.`
				: `Clienta registrada como referida de ${clientaNueva.nombreReferidora}. Progreso de la invitadora: ${clientaNueva.referidosCicloReferidora}/2; bono disponible ${porcentajeTexto(clientaNueva.referidosCicloReferidora * 2.5)}.`
			: "Clienta registrada. Comparte su tarjeta y PIN.");
		renderizarTarjetaClub(clientaNueva);
	} catch (error) {
		console.error("No se pudo buscar o registrar la clienta.", error);
		if (pedirReconectarFirestore(error)) {
			establecerMensajeClub("Firestore pausó la conexión. Recarga el panel para verificar si la tarjeta se registró antes de intentarlo otra vez.", true);
			return;
		}
		establecerMensajeClub(error.message || "No se pudo buscar o guardar la tarjeta. Comprueba los permisos de Firestore.", true);
	} finally {
		clubEnCurso = false;
		deshabilitarControlesClub(false);
	}
});

clubGuardarPerfil.addEventListener("click", async () => {
	if (!esAdministradora() || !clientaClubActual || clubEnCurso) return;
	const telefono = normalizarTelefonoVE(clubTelefonoInput.value);
	const nombre = clubNombreInput.value.trim();
	const categoriaClienta = clubCategoriaInput.value;
	const notaTarifa = clubNotaInput.value.trim();
	const saldoPendienteUsd = normalizarDecimal(clubSaldoPendienteInput.value);
	const detalleDeuda = clubDetalleDeudaInput.value.trim().slice(0, 500);
	const fechaDeuda = clubFechaDeudaInput.value;
	if (!telefonoValido(telefono)) {
		establecerMensajeClub("Ingresa un teléfono venezolano válido antes de guardar el perfil.", true);
		return;
	}
	if (!nombre || !CATEGORIAS_CLIENTA.includes(categoriaClienta) || notaTarifa.length > 160 ||
		!Number.isFinite(saldoPendienteUsd) || saldoPendienteUsd < 0 ||
		(saldoPendienteUsd > 0 && !/^\d{4}-\d{2}-\d{2}$/.test(fechaDeuda))) {
		establecerMensajeClub("Completa un nombre, una categoría válida, una nota y una fecha para cada saldo pendiente.", true);
		return;
	}
	let fichasDuplicadas;
	try {
		fichasDuplicadas = await buscarFichasPorTelefono(telefono, clientaClubActual.docId);
	} catch (error) {
		console.error("No se pudo validar el teléfono de la ficha.", error);
		establecerMensajeClub("No se pudo comprobar si ese teléfono ya está registrado. Inténtalo otra vez.", true);
		return;
	}
	if (fichasDuplicadas.length) {
		establecerMensajeClub(`Ya existe otra ficha para ${telefono}. Abre o selecciona esa ficha en las sugerencias antes de guardar.`, true);
		clubSugerencias.hidden = false;
		return;
	}
	const docIdAnterior = clientaClubActual.docId;
	const docIdNuevo = `${telefono}_${clientaClubActual.pin}`;
	clubEnCurso = true;
	deshabilitarControlesClub(true);
	clubGuardarPerfil.disabled = true;
	try {
		const datosActualizados = {
			telefono,
			telefonoNormalizado: telefono,
			nombre,
			categoriaClienta,
			notaTarifa,
			saldoPendienteUsd: Math.round((saldoPendienteUsd + Number.EPSILON) * 100) / 100,
			detalleDeuda,
			fechaDeuda: saldoPendienteUsd > 0 ? fechaDeuda : "",
			actualizadoEn: serverTimestamp()
		};
		if (docIdNuevo === docIdAnterior) {
			await setDoc(doc(db, "fidelidad", docIdAnterior), datosActualizados, { merge: true });
		} else {
			const refAnterior = doc(db, "fidelidad", docIdAnterior);
			const refNuevo = doc(db, "fidelidad", docIdNuevo);
			await runTransaction(db, async (transaccion) => {
				const [anterior, destino] = await Promise.all([
					transaccion.get(refAnterior),
					transaccion.get(refNuevo)
				]);
				if (!anterior.exists()) throw new Error("No se encontró la ficha actualizada.");
				if (destino.exists()) throw new Error("El número nuevo ya tiene una ficha asociada.");
				transaccion.set(refNuevo, { ...anterior.data(), ...datosActualizados });
				transaccion.delete(refAnterior);
			});
		}
		const clientaActualizada = {
			...clientaClubActual,
			docId: docIdNuevo,
			telefono,
			telefonoNormalizado: telefono,
			nombre,
			categoriaClienta,
			notaTarifa,
			saldoPendienteUsd: Math.round((saldoPendienteUsd + Number.EPSILON) * 100) / 100,
			detalleDeuda,
			fechaDeuda: saldoPendienteUsd > 0 ? fechaDeuda : ""
		};
		clientaClubActual = clientaActualizada;
		clubTelefonoInput.value = telefono;
		renderizarTarjetaClub(clientaActualizada);
		establecerMensajeClub("Perfil y estado de cuenta guardados.");
		renderizarClientasDeuda();
	} catch (error) {
		console.error("No se pudo actualizar el perfil de la clienta.", error);
		if (pedirReconectarFirestore(error)) {
			establecerMensajeClub("Firestore pausó la conexión. Recarga el panel para verificar si el perfil se actualizó.", true);
			return;
		}
		establecerMensajeClub(error.message || "No se pudo actualizar el perfil. Revisa los permisos de Firestore.", true);
	} finally {
		clubEnCurso = false;
		clubGuardarPerfil.disabled = false;
		deshabilitarControlesClub(false);
	}
});

async function sumarReferidaClub() {
	if (!esAdministradora() || !clientaClubActual || clubEnCurso) return;
	clubEnCurso = true;
	deshabilitarControlesClub(true);
	try {
		const ref = doc(db, "fidelidad", clientaClubActual.docId);
		const clienta = await runTransaction(db, async (transaccion) => {
			const actual = await transaccion.get(ref);
			if (!actual.exists()) throw new Error("La tarjeta ya no existe.");
			const datos = actual.data();
			const referidosCiclo = Number.isFinite(Number(datos.referidosCiclo ?? datos.referidosConfirmados))
				? Math.min(2, Math.max(0, Math.floor(Number(datos.referidosCiclo ?? datos.referidosConfirmados))))
				: 0;
			if (referidosCiclo >= 2) {
				return { ...datos, referidosCiclo, bonoYaActivo: true };
			}
			const actualizados = referidosCiclo + 1;
			transaccion.update(ref, {
				referidosCiclo: actualizados,
				actualizadoEn: serverTimestamp()
			});
			return { ...datos, referidosCiclo: actualizados, bonoYaActivo: false };
		});
		renderizarTarjetaClub({
			...clientaClubActual,
			referidosCiclo: clienta.referidosCiclo,
			referidaPor: typeof clienta.referidaPor === "string" ? clienta.referidaPor : ""
		});
		establecerMensajeClub(clienta.bonoYaActivo
			? "La clienta ya tiene el bono +5% activo para usar en sus citas; el progreso se mantiene en 2/2."
			: `Referida confirmada. La clienta ahora tiene ${clienta.referidosCiclo}/2; su bono disponible es ${porcentajeTexto(clienta.referidosCiclo * 2.5)}.`);
	} catch (error) {
		console.error("No se pudo sumar la referida de la clienta.", error);
		if (pedirReconectarFirestore(error)) {
			establecerMensajeClub("Firestore pausó la conexión. Recarga el panel para verificar el progreso antes de volver a intentarlo.", true);
			return;
		}
		establecerMensajeClub(error.message || "No se pudo sumar la referida. Revisa los permisos de Firestore.", true);
	} finally {
		clubEnCurso = false;
		deshabilitarControlesClub(false);
	}
}

async function cambiarVisitasClub(accion) {
	if (!esAdministradora() || !clientaClubActual || clubEnCurso) return;
	clubEnCurso = true;
	deshabilitarControlesClub(true);
	try {
		const ref = doc(db, "fidelidad", clientaClubActual.docId);
		const tarjeta = await runTransaction(db, async (transaccion) => {
			const actual = await transaccion.get(ref);
			if (!actual.exists()) throw new Error("La tarjeta ya no existe.");
			const datos = actual.data();
			const sellosActuales = Math.min(TOTAL_SELLOS, Math.max(0, Math.floor(Number(datos.sellos ?? datos.visitas ?? 0))));
			const referidosCiclo = Number.isFinite(Number(datos.referidosCiclo ?? datos.referidosConfirmados))
				? Math.min(2, Math.max(0, Math.floor(Number(datos.referidosCiclo ?? datos.referidosConfirmados))))
				: 0;
			const tienePremioBase = datos.premioDisponible === true || sellosActuales >= TOTAL_SELLOS;
			const porcentajeDescuento = obtenerDescuentoActual(referidosCiclo, tienePremioBase ? TOTAL_SELLOS : sellosActuales);
			if (accion === "sumar") {
				if (tienePremioBase) throw new Error("Esta clienta ya tiene un premio base pendiente de canje.");
				const sellos = Math.min(sellosActuales + 1, TOTAL_SELLOS);
				transaccion.update(ref, {
					sellos,
					visitas: sellos,
					ultimaVisita: serverTimestamp(),
					premioDisponible: sellos >= TOTAL_SELLOS,
					actualizadoEn: serverTimestamp()
				});
				return {
					...datos,
					sellos,
					visitas: sellos,
					ultimaVisita: new Date(),
					premioDisponible: sellos >= TOTAL_SELLOS,
					referidosCiclo
				};
			}
			if (porcentajeDescuento <= 0) throw new Error("La clienta aún no tiene un descuento disponible.");
			if (!tienePremioBase) {
				transaccion.update(ref, {
					ultimoBonoReferidasPorcentaje: porcentajeDescuento,
					ultimoBonoReferidasEn: serverTimestamp(),
					actualizadoEn: serverTimestamp()
				});
				return {
					...datos,
					sellos: sellosActuales,
					visitas: sellosActuales,
					premioDisponible: false,
					referidosCiclo,
					porcentajeDescuento,
					bonoReferidasAplicado: true,
					cicloReiniciado: false
				};
			}
			transaccion.update(ref, {
				sellos: 0,
				visitas: 0,
				referidosCiclo: 0,
				premioDisponible: false,
				ultimoCanjePorcentaje: porcentajeDescuento,
				ultimoCanjeEn: serverTimestamp(),
				actualizadoEn: serverTimestamp()
			});
			return {
				...datos,
				sellos: 0,
				visitas: 0,
				premioDisponible: false,
				referidosCiclo: 0,
				porcentajeDescuento,
				bonoReferidasAplicado: false,
				cicloReiniciado: true
			};
		});
		renderizarTarjetaClub({
			...clientaClubActual,
			nombre: tarjeta.nombre || clientaClubActual.nombre,
			sellos: tarjeta.sellos ?? tarjeta.visitas ?? 0,
			ultimaVisita: tarjeta.ultimaVisita,
			premioDisponible: tarjeta.premioDisponible === true,
			referidosCiclo: tarjeta.referidosCiclo ?? clientaClubActual.referidosCiclo,
			referidaPor: typeof tarjeta.referidaPor === "string" ? tarjeta.referidaPor : clientaClubActual.referidaPor
		});
		establecerMensajeClub(accion === "sumar"
			? "Visita actualizada."
			: tarjeta.bonoReferidasAplicado
				? `Bono de ${porcentajeTexto(tarjeta.porcentajeDescuento)} aplicado. El bono sigue disponible y las visitas se mantienen en ${tarjeta.visitas}/${TOTAL_SELLOS}.`
				: `Premio de ${porcentajeTexto(tarjeta.porcentajeDescuento)} canjeado; las visitas y el ciclo de referidas volvieron a cero.`);
	} catch (error) {
		console.error("No se pudo actualizar la tarjeta de fidelidad.", error);
		if (pedirReconectarFirestore(error)) {
			establecerMensajeClub("Firestore pausó la conexión. Recarga el panel para verificar el estado de la tarjeta antes de volver a intentarlo.", true);
			return;
		}
		establecerMensajeClub(error.message || "No se pudo actualizar la tarjeta. Revisa los permisos de Firestore.", true);
	} finally {
		clubEnCurso = false;
		deshabilitarControlesClub(false);
	}
}

async function cambiarPinClub() {
	if (!esAdministradora() || !clientaClubActual || clubEnCurso) return;
	const pinPersonalizado = clubNuevoPinInput.value.trim();
	if (pinPersonalizado && !/^\d{4}$/.test(pinPersonalizado)) {
		establecerMensajeClub("El nuevo PIN debe tener exactamente 4 dígitos.", true);
		return;
	}
	clubEnCurso = true;
	deshabilitarControlesClub(true);
	establecerMensajeClub("Actualizando PIN…");
	try {
		let nuevoPin = pinPersonalizado || generarPin();
		let nuevaRef;
		let resultado;
		for (let intento = 0; intento < 10; intento += 1) {
			nuevaRef = doc(db, "fidelidad", `${clientaClubActual.telefono}_${nuevoPin}`);
			if (nuevaRef.id === clientaClubActual.docId) {
				if (pinPersonalizado) throw new Error("Ese ya es el PIN actual de la clienta.");
				nuevoPin = generarPin();
				continue;
			}
			const refAnterior = doc(db, "fidelidad", clientaClubActual.docId);
			try {
				resultado = await runTransaction(db, async (transaccion) => {
					const anterior = await transaccion.get(refAnterior);
					if (!anterior.exists()) throw new Error("No se encontró la tarjeta actual.");
					const destino = await transaccion.get(nuevaRef);
					if (destino.exists()) throw new Error("El PIN ya está en uso para este teléfono.");
					const datos = anterior.data();
					const sellos = Math.min(TOTAL_SELLOS, Math.max(0, Math.floor(Number(datos.sellos ?? datos.visitas ?? 0))));
					const nuevosDatos = {
						...datos,
						telefono: clientaClubActual.telefono,
						pin: nuevoPin,
						sellos,
						ultimaVisita: datos.ultimaVisita ?? null,
						actualizadoEn: serverTimestamp()
					};
					delete nuevosDatos.visitas;
					transaccion.set(nuevaRef, nuevosDatos);
					transaccion.delete(refAnterior);
					return nuevosDatos;
				});
				break;
			} catch (error) {
				if (error.message !== "El PIN ya está en uso para este teléfono." || pinPersonalizado) throw error;
				nuevoPin = generarPin();
			}
		}
		if (!resultado) throw new Error("No se pudo encontrar un PIN disponible. Inténtalo otra vez.");
		const clienta = {
			docId: nuevaRef.id,
			telefono: clientaClubActual.telefono,
			pin: nuevoPin,
			nombre: resultado.nombre || clientaClubActual.nombre,
			categoriaClienta: CATEGORIAS_CLIENTA.includes(resultado.categoriaClienta)
				? resultado.categoriaClienta
				: clientaClubActual.categoriaClienta,
			notaTarifa: typeof resultado.notaTarifa === "string" ? resultado.notaTarifa : clientaClubActual.notaTarifa,
			referidosCiclo: Number.isFinite(Number(resultado.referidosCiclo ?? resultado.referidosConfirmados))
				? Math.min(2, Math.max(0, Math.floor(Number(resultado.referidosCiclo ?? resultado.referidosConfirmados))))
				: 0,
			referidaPor: typeof resultado.referidaPor === "string" ? resultado.referidaPor : "",
			sellos: Number(resultado.sellos ?? 0),
			ultimaVisita: resultado.ultimaVisita ?? null,
			premioDisponible: resultado.premioDisponible === true,
			saldoPendienteUsd: clientaClubActual.saldoPendienteUsd || 0,
			detalleDeuda: clientaClubActual.detalleDeuda || "",
			fechaDeuda: clientaClubActual.fechaDeuda || ""
		};
		clubNuevoPinInput.value = "";
		clubCambioPinForm.hidden = true;
		renderizarTarjetaClub(clienta);
		establecerMensajeClub("PIN actualizado. Indícale el nuevo PIN a la clienta.");
	} catch (error) {
		console.error("No se pudo cambiar el PIN de la tarjeta.", error);
		if (pedirReconectarFirestore(error)) {
			establecerMensajeClub("Firestore pausó la conexión. Recarga el panel para verificar el PIN antes de repetir la acción.", true);
			return;
		}
		establecerMensajeClub(error.message || "No se pudo cambiar el PIN. Comprueba los permisos de Firestore.", true);
	} finally {
		clubEnCurso = false;
		deshabilitarControlesClub(false);
	}
}

clubSumarVisita.addEventListener("click", () => cambiarVisitasClub("sumar"));
clubSumarReferida.addEventListener("click", sumarReferidaClub);
clubCanjearPremio.addEventListener("click", () => cambiarVisitasClub("canjear"));
clubMostrarCambioPin.addEventListener("click", () => {
	clubCambioPinForm.hidden = !clubCambioPinForm.hidden;
	if (!clubCambioPinForm.hidden) {
		clubNuevoPinInput.value = "";
		clubNuevoPinInput.focus();
	}
});
clubCambioPinForm.addEventListener("submit", (evento) => {
	evento.preventDefault();
	cambiarPinClub();
});
clubCopiarNfc.addEventListener("click", async () => {
	if (!esAdministradora() || !clientaClubActual) return;
	const urlNfc = new URL("https://m41k3l.github.io/maynails/fidelidad.html");
	urlNfc.searchParams.set("tel", clientaClubActual.telefono);
	urlNfc.searchParams.set("pin", clientaClubActual.pin);
	try {
		await navigator.clipboard.writeText(urlNfc.href);
		establecerMensajeClub("Enlace NFC copiado al portapapeles.");
	} catch (error) {
		console.error("No se pudo copiar el enlace NFC.", error);
		establecerMensajeClub("No se pudo copiar el enlace. Comprueba los permisos del portapapeles.", true);
	}
});

loginButton.addEventListener("click", async () => {
	if (inicioSesionEnCurso) return;
	inicioSesionEnCurso = true;
	loginButton.disabled = true;
	authStatus.textContent = "Abriendo inicio de sesión de Google…";

	try {
		await signInWithPopup(auth, proveedorGoogle);
	} catch (error) {
		console.error("No se pudo iniciar sesión con Google.", error);
		authStatus.textContent = error.code === "auth/popup-closed-by-user"
			? "Se cerró la ventana de inicio de sesión."
			: "No se pudo iniciar sesión. Revisa la configuración de Firebase Authentication.";
	} finally {
		inicioSesionEnCurso = false;
		loginButton.disabled = false;
	}
});

logoutButton.addEventListener("click", async () => {
	logoutButton.disabled = true;
	try {
		await signOut(auth);
		authStatus.textContent = "Sesión cerrada.";
	} catch (error) {
		console.error("No se pudo cerrar la sesión de Firebase.", error);
		authStatus.textContent = "No se pudo cerrar sesión. Inténtalo de nuevo.";
	} finally {
		logoutButton.disabled = false;
	}
});

onAuthStateChanged(auth, (user) => {
	if (cancelarMovimientos) {
		cancelarMovimientos();
		cancelarMovimientos = null;
	}
	if (cancelarInventario) {
		cancelarInventario();
		cancelarInventario = null;
	}
	if (cancelarCitas) {
		cancelarCitas();
		cancelarCitas = null;
	}
	if (cancelarResumenCitas) {
		cancelarResumenCitas();
		cancelarResumenCitas = null;
	}
	if (cancelarConfigAgenda) {
		cancelarConfigAgenda();
		cancelarConfigAgenda = null;
	}
	if (cancelarFidelidad) {
		cancelarFidelidad();
		cancelarFidelidad = null;
	}
	if (cancelarCatalogo) {
		cancelarCatalogo();
		cancelarCatalogo = null;
	}
	modulosCargados = {
		inventario: false,
		estadisticas: false,
		agenda: false,
		club: false,
		catalogo: false,
		fidelidad: false
	};
	movimientosHistoricosCargados = false;
	movimientosHistoricosListos = false;
	movimientosFechaConsultada = "";
	fidelidadCargada = false;
	citasAgendaCargadas = false;

	if (user && !CORREOS_ADMIN.has((user.email || "").toLowerCase())) {
		cuentaRechazada = true;
		usuarioActual = null;
		app.hidden = true;
		app.setAttribute("inert", "");
		loginButton.hidden = false;
		loginButton.disabled = false;
		logoutButton.hidden = true;
		authStatus.textContent = "Esta cuenta no está autorizada para administrar MayNails.";
		signOut(auth).catch((error) => {
			console.error("No se pudo cerrar la sesión de una cuenta no autorizada.", error);
			authStatus.textContent = "Cuenta no autorizada. No se pudo cerrar su sesión automáticamente.";
		});
		return;
	}

	usuarioActual = user;
	if (!user) {
		movimientos = [];
		citasResumenPendientes = [];
		inventario = [];
		renderizarInventario();
		clientas = [];
		renderizarClientasDeuda();
		citasAgenda = [];
		catalogoDisenos = [];
		imgbbApiKey = "";
		if (catalogoAdminGrid) catalogoAdminGrid.replaceChildren();
		if (catalogoAdminVacio) catalogoAdminVacio.hidden = false;
		if (catalogoImgbbSection) catalogoImgbbSection.hidden = true;
		if (adminMobileRail) {
			adminMobileRail.classList.remove("is-open");
			adminMobileRail.setAttribute("aria-hidden", "true");
		}
		if (adminRailFab) adminRailFab.classList.remove("is-visible");
		if (adminRailBackdrop) adminRailBackdrop.hidden = true;
		tabla.replaceChildren();
		for (const selector of citasResumenSelectores) {
			selector.replaceChildren(new Option("Sin cita vinculada", ""));
		}
		agendaCitasLista.replaceChildren();
		agendaCitasVacio.hidden = false;
		if (garantiasLista) garantiasLista.replaceChildren();
		if (garantiasVacio) garantiasVacio.hidden = false;
		historialVacio.hidden = false;
		clientaClubActual = null;
		clubTarjeta.hidden = true;
		clubAdminForm.reset();
		clubGuardarPerfil.hidden = true;
		clubCambioPinForm.hidden = true;
		clubAdminMensaje.textContent = "";
		clubAdminMensaje.classList.remove("es-error");
		app.hidden = true;
		app.setAttribute("inert", "");
		loginButton.hidden = false;
		loginButton.disabled = false;
		logoutButton.hidden = true;
		authStatus.textContent = cuentaRechazada
			? "Esta cuenta no está autorizada. Inicia sesión con una cuenta autorizada."
			: "Inicia sesión con tu cuenta de Google.";
		cuentaRechazada = false;
		return;
	}

	loginButton.hidden = true;
	logoutButton.hidden = false;
	authStatus.textContent = `Sesión iniciada: ${user.email ?? "Google"}`;
	app.hidden = false;
	app.removeAttribute("inert");
	void cargarTasasFirestore(user, form.elements.fecha.value);
	escucharMovimientos(user);
	escucharResumenCitas(user);
	if (catalogoImgbbSection) {
		catalogoImgbbSection.hidden = (user.email || "").trim().toLowerCase() !== "riveromaikel65@gmail.com";
	}
}, (error) => {
	console.error("No se pudo verificar la sesión de Firebase Authentication.", error);
	usuarioActual = null;
	app.hidden = true;
	app.setAttribute("inert", "");
	loginButton.hidden = false;
	loginButton.disabled = false;
	logoutButton.hidden = true;
	authStatus.textContent = "No se pudo verificar la sesión. Recarga la página e inténtalo de nuevo.";
});

if ("serviceWorker" in navigator) {
	window.addEventListener("load", () => {
		navigator.serviceWorker.register("./sw.js")
			.catch((error) => {
				console.error("No se pudo registrar el Service Worker de MayNails.", error);
			});
	});
}

const GARANTIA_MS = 72 * 60 * 60 * 1000;
let citaEvidenciaActual = null;
let fotoEvidenciaComprimida = "";
let guardandoEvidenciaCita = false;

function comprimirImagenEvidencia(archivo) {
	return new Promise((resolve, reject) => {
		if (!archivo || !archivo.type.startsWith("image/")) {
			reject(new Error("Selecciona un archivo de imagen válido."));
			return;
		}
		const url = URL.createObjectURL(archivo);
		const imagen = new Image();
		imagen.onload = () => {
			try {
				const maxAncho = 600;
				let ancho = imagen.naturalWidth || imagen.width;
				let alto = imagen.naturalHeight || imagen.height;
				if (!ancho || !alto) {
					reject(new Error("No se pudieron leer las dimensiones de la imagen."));
					return;
				}
				if (ancho > maxAncho) {
					alto = Math.max(1, Math.round((alto * maxAncho) / ancho));
					ancho = maxAncho;
				}
				const canvas = document.createElement("canvas");
				canvas.width = ancho;
				canvas.height = alto;
				const contexto = canvas.getContext("2d");
				if (!contexto) {
					reject(new Error("No se pudo inicializar el lienzo para comprimir la imagen."));
					return;
				}
				contexto.drawImage(imagen, 0, 0, ancho, alto);
				let dataUrl = canvas.toDataURL("image/webp", 0.7);
				if (!dataUrl.startsWith("data:image/webp")) {
					dataUrl = canvas.toDataURL("image/jpeg", 0.7);
				}
				resolve(dataUrl);
			} catch (error) {
				reject(error);
			} finally {
				URL.revokeObjectURL(url);
			}
		};
		imagen.onerror = () => {
			URL.revokeObjectURL(url);
			reject(new Error("No se pudo cargar la imagen seleccionada."));
		};
		imagen.src = url;
	});
}

function limpiarPreviewEvidencia() {
	fotoEvidenciaComprimida = "";
	if (evidenciaFotoInput) evidenciaFotoInput.value = "";
	if (evidenciaPreviewImg) evidenciaPreviewImg.removeAttribute("src");
	if (evidenciaPreviewInfo) evidenciaPreviewInfo.textContent = "";
	if (evidenciaPreviewWrap) evidenciaPreviewWrap.hidden = true;
}

function cerrarModalEvidencia() {
	if (guardandoEvidenciaCita) return;
	citaEvidenciaActual = null;
	limpiarPreviewEvidencia();
	if (evidenciaDisenoInput) evidenciaDisenoInput.value = "";
	if (evidenciaModalMensaje) {
		evidenciaModalMensaje.textContent = "";
		evidenciaModalMensaje.classList.remove("es-error");
	}
	if (modalEvidenciaAtencion?.open) modalEvidenciaAtencion.close();
}

function abrirModalEvidenciaCita(cita) {
	if (!modalEvidenciaAtencion) return;
	citaEvidenciaActual = cita;
	limpiarPreviewEvidencia();
	const titular = cita.datos?.titular || {};
	const nombre = titular.nombre || "Clienta";
	const servicios = Array.isArray(cita.servicios) && cita.servicios.length ? cita.servicios.join(", ") : "Servicios por confirmar";
	const horaRango = cita.horaFin ? `${cita.hora} – ${cita.horaFin}` : (cita.hora || "");
	evidenciaCitaResumen.textContent = `${nombre} · ${fechaLegible(cita.fecha)} (${horaRango}) · ${servicios}`;
	evidenciaDisenoInput.value = typeof cita.datos?.disenoAplicado === "string" ? cita.datos.disenoAplicado : "";
	evidenciaModalMensaje.textContent = "";
	evidenciaModalMensaje.classList.remove("es-error");
	evidenciaConfirmar.disabled = false;
	evidenciaConfirmar.textContent = "Confirmar y guardar";
	modalEvidenciaAtencion.showModal();
	evidenciaDisenoInput.focus();
}

if (evidenciaFotoInput) {
	evidenciaFotoInput.addEventListener("change", async () => {
		const archivo = evidenciaFotoInput.files?.[0];
		if (!archivo) {
			limpiarPreviewEvidencia();
			return;
		}
		evidenciaModalMensaje.textContent = "Comprimiendo imagen…";
		evidenciaModalMensaje.classList.remove("es-error");
		try {
			const base64 = await comprimirImagenEvidencia(archivo);
			fotoEvidenciaComprimida = base64;
			evidenciaPreviewImg.src = base64;
			const tamanoKb = Math.round((base64.length * 3) / 4 / 1024);
			evidenciaPreviewInfo.textContent = `Lista (~${tamanoKb} KB)`;
			evidenciaPreviewWrap.hidden = false;
			evidenciaModalMensaje.textContent = "";
		} catch (error) {
			console.error("Error al comprimir foto de evidencia.", error);
			limpiarPreviewEvidencia();
			evidenciaModalMensaje.textContent = error.message || "No se pudo procesar la imagen.";
			evidenciaModalMensaje.classList.add("es-error");
		}
	});
}

if (evidenciaQuitarFoto) {
	evidenciaQuitarFoto.addEventListener("click", () => {
		limpiarPreviewEvidencia();
		evidenciaModalMensaje.textContent = "";
	});
}

if (evidenciaCancelar) {
	evidenciaCancelar.addEventListener("click", cerrarModalEvidencia);
}

if (evidenciaModalCerrar) {
	evidenciaModalCerrar.addEventListener("click", cerrarModalEvidencia);
}

if (modalEvidenciaAtencion) {
	modalEvidenciaAtencion.addEventListener("click", (evento) => {
		if (evento.target === modalEvidenciaAtencion) cerrarModalEvidencia();
	});
}

if (evidenciaAtencionForm) {
	evidenciaAtencionForm.addEventListener("submit", async (evento) => {
		evento.preventDefault();
		if (guardandoEvidenciaCita || !citaEvidenciaActual) return;
		guardandoEvidenciaCita = true;
		evidenciaConfirmar.disabled = true;
		evidenciaConfirmar.textContent = "Guardando…";
		evidenciaModalMensaje.textContent = "Registrando atención y evidencia…";
		evidenciaModalMensaje.classList.remove("es-error");
		mensajeCitaPersistente = "";
		try {
			await cambiarEstadoCita(citaEvidenciaActual, "atendida", {
				disenoAplicado: evidenciaDisenoInput.value,
				fotoEvidenciaBase64: fotoEvidenciaComprimida
			});
			mensajeCitaPersistente = "✅ Cita marcada como atendida, visita registrada y respaldo guardado.";
			citasAdminMensaje.textContent = mensajeCitaPersistente;
			citasAdminMensaje.classList.remove("es-error");
			guardandoEvidenciaCita = false;
			cerrarModalEvidencia();
		} catch (error) {
			console.error("No se pudo confirmar la cita atendida.", error);
			guardandoEvidenciaCita = false;
			evidenciaConfirmar.disabled = false;
			evidenciaConfirmar.textContent = "Confirmar y guardar";
			if (pedirReconectarFirestore(error)) {
				evidenciaModalMensaje.textContent = "Firestore pausó la conexión. Recarga el panel para verificar la cita antes de reintentar.";
				evidenciaModalMensaje.classList.add("es-error");
				return;
			}
			evidenciaModalMensaje.textContent = mensajePermisoDenegadoCita(error, "guardar la atención");
			evidenciaModalMensaje.classList.add("es-error");
		}
	});
}

function obtenerTimestampAtencionMs(cita) {
	if (typeof cita.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(cita.fecha)) {
		const horaFinVal = typeof cita.horaFin === "string" && /^\d{2}:\d{2}$/.test(cita.horaFin)
			? cita.horaFin
			: horaFinCita(cita);
		const horaRef = /^\d{2}:\d{2}$/.test(horaFinVal)
			? horaFinVal
			: (typeof cita.hora === "string" && /^\d{2}:\d{2}$/.test(cita.hora) ? cita.hora : "18:00");
		const parsed = new Date(`${cita.fecha}T${horaRef}:00`).getTime();
		if (Number.isFinite(parsed)) return parsed;
	}
	return timestampMs(cita.atendidaEn) || timestampMs(cita.actualizadaEn) || timestampMs(cita.creadaEn) || 0;
}

function formatearFechaHoraAtencion(cita, atencionMs) {
	if (typeof cita.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(cita.fecha)) {
		const horaFin = typeof cita.horaFin === "string" && /^\d{2}:\d{2}$/.test(cita.horaFin)
			? cita.horaFin
			: horaFinCita(cita);
		const horaTexto = horaFin && typeof cita.hora === "string" && cita.hora
			? formatearHora12h(`${cita.hora} - ${horaFin}`)
			: (typeof cita.hora === "string" && cita.hora ? formatearHora12h(cita.hora) : "");
		return horaTexto ? `${fechaLegible(cita.fecha)} · ${horaTexto}` : fechaLegible(cita.fecha);
	}
	if (atencionMs > 0) {
		return new Date(atencionMs).toLocaleString("es-VE", {
			day: "2-digit",
			month: "short",
			year: "numeric",
			hour: "2-digit",
			minute: "2-digit",
			hour12: true
		});
	}
	return "Fecha sin registro";
}

function calcularEstadoGarantia(atencionMs) {
	if (!atencionMs) {
		return { activa: false, texto: "Garantía vencida (fecha sin registro)" };
	}
	const transcurridoMs = Math.max(0, Date.now() - atencionMs);
	if (transcurridoMs <= GARANTIA_MS) {
		const restanteMs = GARANTIA_MS - transcurridoMs;
		const dias = Math.floor(restanteMs / (24 * 60 * 60 * 1000));
		const horasTotales = Math.max(1, Math.ceil(restanteMs / (60 * 60 * 1000)));
		const horasParciales = Math.floor((restanteMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
		const detalle = dias >= 1
			? `${dias} ${dias === 1 ? "día" : "días"}${horasParciales > 0 ? ` y ${horasParciales} h` : ""}`
			: `${horasTotales} ${horasTotales === 1 ? "hora" : "horas"}`;
		return { activa: true, texto: `En garantía (quedan ${detalle})` };
	}
	const diasVencida = Math.max(1, Math.ceil((transcurridoMs - GARANTIA_MS) / (24 * 60 * 60 * 1000)));
	return {
		activa: false,
		texto: `Garantía vencida (hace ${diasVencida} ${diasVencida === 1 ? "día" : "días"})`
	};
}

function abrirVisorEvidencia(titulo, fotoSrc, diseno) {
	if (!modalVisorEvidencia || !fotoSrc) return;
	visorEvidenciaTitulo.textContent = titulo;
	visorEvidenciaImg.src = fotoSrc;
	visorEvidenciaDiseno.textContent = diseno ? `Diseño aplicado: ${diseno}` : "Sin descripción de diseño registrada.";
	modalVisorEvidencia.showModal();
}

if (visorEvidenciaCerrar) {
	visorEvidenciaCerrar.addEventListener("click", () => modalVisorEvidencia.close());
}

if (modalVisorEvidencia) {
	modalVisorEvidencia.addEventListener("click", (evento) => {
		if (evento.target === modalVisorEvidencia) modalVisorEvidencia.close();
	});
}

async function copiarTextoPortapapeles(texto) {
	if (navigator.clipboard?.writeText) {
		await navigator.clipboard.writeText(texto);
		return;
	}
	const area = document.createElement("textarea");
	area.value = texto;
	area.style.position = "fixed";
	area.style.opacity = "0";
	document.body.append(area);
	area.select();
	document.execCommand("copy");
	area.remove();
}

function renderizarHistorialGarantias() {
	if (!garantiasLista || !garantiasVacio) return;
	const filtro = (garantiasBuscador?.value || "").trim().toLocaleLowerCase("es");
	const filtroDigitos = filtro.replace(/\D/g, "");
	const atendidas = citasAgenda
		.filter((cita) => cita.estado === "atendida")
		.map((cita) => {
			const atencionMs = obtenerTimestampAtencionMs(cita);
			return {
				cita,
				atencionMs,
				garantia: calcularEstadoGarantia(atencionMs)
			};
		})
		.sort((a, b) => b.atencionMs - a.atencionMs);

	const totalEnGarantia = atendidas.filter(({ garantia }) => garantia.activa).length;

	const filtradas = atendidas.filter(({ cita, garantia }) => {
		if (filtroGarantiaEstado === "vigentes" && !garantia.activa) return false;
		if (filtroGarantiaEstado === "vencidas" && garantia.activa) return false;
		if (!filtro) return true;
		const titular = cita.datos?.titular || {};
		const nombre = (titular.nombre || "").toLocaleLowerCase("es");
		const telefono = String(titular.telefonoNormalizado || titular.telefono || "").toLocaleLowerCase("es");
		const telefonoDigitos = telefono.replace(/\D/g, "");
		return nombre.includes(filtro) ||
			telefono.includes(filtro) ||
			(filtroDigitos.length >= 2 && telefonoDigitos.includes(filtroDigitos));
	});

	garantiasLista.replaceChildren();
	if (garantiasResumen) {
		garantiasResumen.textContent = `Mostrando ${filtradas.length} de ${atendidas.length} ${atendidas.length === 1 ? "cita" : "citas"} · ${totalEnGarantia} en garantía vigente`;
	}

	if (!filtradas.length) {
		garantiasVacio.textContent = atendidas.length
			? "No hay citas atendidas que coincidan con los filtros actuales."
			: "Todavía no hay citas atendidas registradas.";
		garantiasVacio.hidden = false;
		return;
	}
	garantiasVacio.hidden = true;

	for (const { cita, atencionMs, garantia } of filtradas) {
		const datos = cita.datos || {};
		const titular = datos.titular || {};
		const nombre = titular.nombre || "Clienta sin nombre";
		const telefono = titular.telefonoNormalizado || titular.telefono || "Sin teléfono";
		const servicios = Array.isArray(cita.servicios) && cita.servicios.length ? cita.servicios.join(", ") : "Servicios no especificados";
		const diseno = typeof datos.disenoAplicado === "string" ? datos.disenoAplicado.trim() : "";
		const foto = typeof datos.fotoEvidenciaBase64 === "string" ? datos.fotoEvidenciaBase64 : "";
		const fechaHora = formatearFechaHoraAtencion(cita, atencionMs);

		const card = document.createElement("article");
		card.className = "garantia-card";

		// Línea 1: Nombre, teléfono, insignia compacta y botón pequeño Copiar respaldo
		const linea1 = document.createElement("div");
		linea1.className = "garantia-card-linea1";

		const identidad = document.createElement("div");
		identidad.className = "garantia-identidad";
		const titulo = document.createElement("strong");
		titulo.className = "garantia-nombre";
		titulo.textContent = nombre;
		const telSpan = document.createElement("span");
		telSpan.className = "garantia-telefono";
		telSpan.textContent = telefono;
		identidad.append(titulo, telSpan);

		const controles = document.createElement("div");
		controles.className = "garantia-linea1-acciones";
		const badge = document.createElement("span");
		badge.className = `garantia-badge ${garantia.activa ? "garantia-badge-activa" : "garantia-badge-vencida"}`;
		badge.textContent = garantia.texto;

		const copiarBtn = document.createElement("button");
		copiarBtn.type = "button";
		copiarBtn.className = "caja-exportar garantia-copiar-btn";
		copiarBtn.textContent = "Copiar respaldo";
		copiarBtn.addEventListener("click", async () => {
			const textoRespaldo = [
				"✨ Respaldo de Atención · MayNails Studio",
				`Clienta: ${nombre} (${telefono})`,
				`Fecha y hora de atención: ${fechaHora}`,
				`Servicios: ${servicios}`,
				`Diseño registrado: ${diseno || "Sin descripción registrada"}`,
				`Estado de garantía (3 días): ${garantia.texto}`
			].join("\n");
			try {
				await copiarTextoPortapapeles(textoRespaldo);
				copiarBtn.textContent = "¡Copiado!";
				window.setTimeout(() => {
					copiarBtn.textContent = "Copiar respaldo";
				}, 2000);
			} catch (error) {
				console.error("No se pudo copiar el respaldo.", error);
				copiarBtn.textContent = "Error al copiar";
			}
		});

		controles.append(badge, copiarBtn);
		linea1.append(identidad, controles);

		// Línea 2: Fecha/hora 12h, servicios, diseño aplicado y miniatura 40px (si existe foto)
		const linea2 = document.createElement("div");
		linea2.className = "garantia-card-linea2";

		const detalles = document.createElement("p");
		detalles.className = "garantia-linea2-texto";
		detalles.textContent = `${fechaHora} · ${servicios} · Diseño: ${diseno || "Sin descripción"}`;
		linea2.append(detalles);

		if (foto) {
			const botonFoto = document.createElement("button");
			botonFoto.type = "button";
			botonFoto.className = "garantia-thumb-btn";
			botonFoto.setAttribute("aria-label", `Ampliar evidencia de ${nombre}`);
			const thumb = document.createElement("img");
			thumb.className = "garantia-thumb-img";
			thumb.src = foto;
			thumb.alt = `Evidencia de ${nombre}`;
			botonFoto.append(thumb);
			botonFoto.addEventListener("click", () => {
				abrirVisorEvidencia(`${nombre} · ${fechaHora}`, foto, diseno);
			});
			linea2.append(botonFoto);
		}

		card.append(linea1, linea2);
		garantiasLista.append(card);
	}
}

function exportarEstadisticasXlsx() {
	if (!window.XLSX) {
		if (estadisticasExportarMensaje) {
			estadisticasExportarMensaje.textContent = "No se pudo cargar el módulo de exportación Excel. Recarga la página.";
			estadisticasExportarMensaje.classList.add("es-error");
		}
		return;
	}
	const XLSX = window.XLSX;
	const ahoraMs = Date.now();
	const mesActual = fechaLocal().slice(0, 7);
	const hoy = fechaLocal();

	const citasPendientes = citasAgenda.filter((cita) => cita.estado === "solicitada" || cita.estado === "confirmada").length;
	const atendidas = citasAgenda
		.filter((cita) => cita.estado === "atendida")
		.map((cita) => {
			const atencionMs = obtenerTimestampAtencionMs(cita);
			const garantia = calcularEstadoGarantia(atencionMs);
			const diasTranscurridos = atencionMs > 0
				? Number((Math.max(0, ahoraMs - atencionMs) / (24 * 60 * 60 * 1000)).toFixed(1))
				: 0;
			return { cita, atencionMs, garantia, diasTranscurridos };
		})
		.sort((a, b) => b.atencionMs - a.atencionMs);

	const atendidasMes = atendidas.filter(({ cita }) =>
		typeof cita.fecha === "string" && cita.fecha.startsWith(mesActual)
	).length;
	const enGarantia = atendidas.filter(({ garantia }) => garantia.activa).length;
	const vencidas = atendidas.length - enGarantia;
	const movimientosHoy = movimientos.filter((m) => normalizarFechaMovimiento(m.fecha) === hoy).length;
	const referidasCount = clientas.filter((c) => c.sinTelefono === true || Boolean(c.referidaPor)).length;

	const clientasConDeuda = clientas
		.filter((c) => Number(c.saldoPendienteUsd) > 0)
		.map((c) => [
			typeof c.nombre === "string" && c.nombre.trim() ? c.nombre.trim() : "Clienta sin nombre",
			normalizarTelefonoVE(c.telefonoNormalizado || c.telefono) || "Sin teléfono",
			Number(c.saldoPendienteUsd || 0)
		]);

	const topClientas = [...clientas]
		.map((perfil) => ({
			nombre: typeof perfil.nombre === "string" && perfil.nombre.trim() ? perfil.nombre.trim() : "Clienta sin nombre",
			total: Math.max(0, Number(perfil.totalVisitasHistoricas) || Number(perfil.visitas ?? perfil.sellos ?? 0)),
			ultima: perfil.ultimaVisita && typeof perfil.ultimaVisita.toDate === "function"
				? perfil.ultimaVisita.toDate().toLocaleDateString("es-VE")
				: "Sin visitas"
		}))
		.sort((a, b) => b.total - a.total)
		.slice(0, 5);

	const conteoServicios = new Map();
	let totalServicios = 0;
	for (const { cita } of atendidas) {
		for (const servicio of Array.isArray(cita.servicios) ? cita.servicios : []) {
			conteoServicios.set(servicio, (conteoServicios.get(servicio) || 0) + 1);
			totalServicios += 1;
		}
	}
	const serviciosOrdenados = [...conteoServicios.entries()]
		.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

	// Hoja 1: Resumen de estadísticas (bloques limpios con fórmulas SUM)
	const aoaResumen = [
		["MayNails Studio · Resumen de Estadísticas", "", ""],
		["Datos del reporte", "", ""],
		["Fecha del reporte", hoy, ""],
		["Generado el", new Date().toLocaleString("es-VE", { hour12: true }), ""],
		[],
		["Indicadores principales", "Valor", "Observación"],
		["Citas pendientes", citasPendientes, "Solicitadas y confirmadas"],
		["Clientas registradas (Club VIP)", clientas.length, `${referidasCount} por referencia`],
		["Movimientos registrados hoy", movimientosHoy, "En caja"],
		["Citas atendidas este mes", atendidasMes, mesActual],
		["Garantías vigentes (≤ 3 días)", enGarantia, "Dentro de 72h"],
		["Garantías vencidas (> 3 días)", vencidas, "Fuera de plazo"],
		["Total citas atendidas (Histórico)", excelCeldaFormula("SUM(B11:B12)", "#,##0"), "Vigentes + vencidas"]
	];
	const configResumen = [
		[0, "titulo"],
		[1, "seccion"],
		[2, "dato"],
		[3, "dato"],
		[5, "encabezado"],
		[6, "dato", { 1: "#,##0" }],
		[7, "dato", { 1: "#,##0" }],
		[8, "dato", { 1: "#,##0" }],
		[9, "dato", { 1: "#,##0" }],
		[10, "dato", { 1: "#,##0" }],
		[11, "dato", { 1: "#,##0" }],
		[12, "total", { 1: "#,##0" }]
	];

	// Bloque Top 5 clientas
	aoaResumen.push([]);
	const idxTopEnc = aoaResumen.length;
	aoaResumen.push(["Top 5 clientas más frecuentes", "Atenciones", "Última visita"]);
	configResumen.push([idxTopEnc, "encabezado"]);
	const topInicioExcel = idxTopEnc + 2;
	if (topClientas.length) {
		for (const c of topClientas) {
			const r = aoaResumen.length;
			aoaResumen.push([c.nombre, c.total, c.ultima]);
			configResumen.push([r, "dato", { 1: "#,##0" }]);
		}
		const topFinExcel = aoaResumen.length;
		const rTotalTop = aoaResumen.length;
		aoaResumen.push(["Total atenciones Top 5", excelCeldaFormula(`SUM(B${topInicioExcel}:B${topFinExcel})`, "#,##0"), ""]);
		configResumen.push([rTotalTop, "total", { 1: "#,##0" }]);
	} else {
		const rVacio = aoaResumen.length;
		aoaResumen.push(["Sin atenciones registradas", 0, "—"]);
		configResumen.push([rVacio, "dato", { 1: "#,##0" }]);
	}

	// Bloque Deudas pendientes
	aoaResumen.push([]);
	const idxDeudaEnc = aoaResumen.length;
	aoaResumen.push(["Deudas pendientes (Fiado)", "Teléfono", "Saldo USD"]);
	configResumen.push([idxDeudaEnc, "encabezado"]);
	const deudaInicioExcel = idxDeudaEnc + 2;
	if (clientasConDeuda.length) {
		for (const fila of clientasConDeuda) {
			const r = aoaResumen.length;
			aoaResumen.push(fila);
			configResumen.push([r, "dato", { 2: '"$"#,##0.00' }]);
		}
		const deudaFinExcel = aoaResumen.length;
		const rTotalDeuda = aoaResumen.length;
		aoaResumen.push(["Total por cobrar (Fiado)", "", excelCeldaFormula(`SUM(C${deudaInicioExcel}:C${deudaFinExcel})`, '"$"#,##0.00')]);
		configResumen.push([rTotalDeuda, "total", { 2: '"$"#,##0.00' }]);
	} else {
		const rSinDeuda = aoaResumen.length;
		aoaResumen.push(["Sin cuentas por cobrar", "—", 0]);
		configResumen.push([rSinDeuda, "dato", { 2: '"$"#,##0.00' }]);
	}

	const hojaResumen = XLSX.utils.aoa_to_sheet(aoaResumen);
	hojaResumen["!merges"] = [
		{ s: { r: 0, c: 0 }, e: { r: 0, c: 2 } },
		{ s: { r: 1, c: 0 }, e: { r: 1, c: 2 } }
	];
	excelEstilizarRangoResumen(XLSX, hojaResumen, configResumen, 3);

	// Hoja 2: Historial y Garantías (sin columnas duplicadas, con autoFilter y fila de totales SUM)
	const filasGarantiasDatos = atendidas.map(({ cita, atencionMs, garantia, diasTranscurridos }) => {
		const datos = cita.datos || {};
		const titular = datos.titular || {};
		return [
			formatearFechaHoraAtencion(cita, atencionMs),
			titular.nombre || "Clienta sin nombre",
			titular.telefonoNormalizado || titular.telefono || "Sin teléfono",
			Array.isArray(cita.servicios) && cita.servicios.length ? cita.servicios.join(", ") : "Servicios no especificados",
			typeof datos.disenoAplicado === "string" && datos.disenoAplicado.trim() ? datos.disenoAplicado.trim() : "Sin descripción",
			garantia.texto,
			diasTranscurridos,
			typeof datos.fotoEvidenciaBase64 === "string" && datos.fotoEvidenciaBase64 ? "Sí" : "No"
		];
	});
	const ultimaFilaGar = 1 + filasGarantiasDatos.length;
	const filaTotalGar = [
		"TOTALES",
		`${filasGarantiasDatos.length} citas atendidas`,
		"",
		"",
		"",
		`${enGarantia} vigentes / ${vencidas} vencidas`,
		filasGarantiasDatos.length ? excelCeldaFormula(`SUM(G2:G${ultimaFilaGar})`, "#,##0.0") : 0,
		""
	];
	const filasGarantias = [
		["Fecha y hora (12h)", "Clienta", "Teléfono", "Servicios", "Diseño aplicado", "Estado de garantía (3 días)", "Días transcurridos", "Evidencia"],
		...filasGarantiasDatos,
		filaTotalGar
	];
	const hojaGarantias = XLSX.utils.aoa_to_sheet(filasGarantias);
	hojaGarantias["!autofilter"] = { ref: `A1:H${Math.max(1, ultimaFilaGar)}` };
	excelEstilizarTablaDetalle(
		XLSX,
		hojaGarantias,
		filasGarantias.length,
		8,
		{ 6: "#,##0.0" },
		true
	);

	// Hoja 3: Servicios y métricas (con autoFilter y fila de totales SUM)
	const filasServiciosDatos = serviciosOrdenados.map(([servicio, cantidad]) => [
		servicio,
		cantidad,
		totalServicios > 0 ? Number(((cantidad / totalServicios) * 100).toFixed(1)) : 0
	]);
	const ultimaFilaServ = 1 + filasServiciosDatos.length;
	const filasServicios = [
		["Servicio", "Cantidad atendida", "% del total"],
		...filasServiciosDatos,
		[
			"TOTALES",
			filasServiciosDatos.length ? excelCeldaFormula(`SUM(B2:B${ultimaFilaServ})`, "#,##0") : 0,
			filasServiciosDatos.length ? excelCeldaFormula(`SUM(C2:C${ultimaFilaServ})`, "0.0") : 0
		]
	];
	const hojaServicios = XLSX.utils.aoa_to_sheet(filasServicios);
	hojaServicios["!autofilter"] = { ref: `A1:C${Math.max(1, ultimaFilaServ)}` };
	excelEstilizarTablaDetalle(
		XLSX,
		hojaServicios,
		filasServicios.length,
		3,
		{ 1: "#,##0", 2: "0.0" },
		true
	);

	const libro = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(libro, hojaResumen, "Resumen de estadísticas");
	XLSX.utils.book_append_sheet(libro, hojaGarantias, "Historial y Garantías");
	XLSX.utils.book_append_sheet(libro, hojaServicios, "Servicios y métricas");

	try {
		XLSX.writeFile(libro, `maynails-estadisticas-${fechaLocal()}.xlsx`);
		if (estadisticasExportarMensaje) {
			estadisticasExportarMensaje.textContent = "✅ Estadísticas exportadas a Excel.";
			estadisticasExportarMensaje.classList.remove("es-error");
		}
	} catch (error) {
		console.error("No se pudo exportar las estadísticas a Excel.", error);
		if (estadisticasExportarMensaje) {
			estadisticasExportarMensaje.textContent = "No se pudo generar el archivo Excel. Inténtalo de nuevo.";
			estadisticasExportarMensaje.classList.add("es-error");
		}
	}
}

if (garantiasBuscador) {
	garantiasBuscador.addEventListener("input", renderizarHistorialGarantias);
}

for (const botonFiltro of garantiasFiltrosBotones) {
	botonFiltro.addEventListener("click", () => {
		filtroGarantiaEstado = botonFiltro.dataset.filtroGarantia || "todas";
		for (const btn of garantiasFiltrosBotones) {
			const activo = btn === botonFiltro;
			btn.classList.toggle("is-active", activo);
			btn.setAttribute("aria-pressed", String(activo));
		}
		renderizarHistorialGarantias();
	});
}

if (exportarEstadisticasBtn) {
	exportarEstadisticasBtn.addEventListener("click", exportarEstadisticasXlsx);
}

// === CATÁLOGO Y ÁLBUM DE DISEÑOS ===
const SERVICIOS_CATALOGO = [
	"Manicure",
	"Nivelación",
	"Softgel",
	"Jellytips",
	"Dual",
	"Esculpido",
	"Pedicure",
	"Quiropedia",
	"Uñas adicional",
	"Retiro",
	"Laser"
];
const MATERIALES_CATALOGO = ["Base rubber", "Gel", "Acrílico", "Poligel"];
const LIMITE_LOTE_CATALOGO = 20;
const LIMITE_RESPALDO_FIRESTORE_CATALOGO = 35;
const catalogoDisenosRef = collection(db, "catalogo_disenos");
const imgbbConfigRef = doc(db, "config_privada", "imgbb");

const catalogoImgbbSection = document.getElementById("catalogo-imgbb-section");
const catalogoImgbbForm = document.getElementById("catalogo-imgbb-form");
const catalogoImgbbKeyInput = document.getElementById("catalogo-imgbb-key");
const catalogoImgbbEstado = document.getElementById("catalogo-imgbb-estado");
const catalogoCargaMensaje = document.getElementById("catalogo-carga-mensaje");
const catalogoLoteForm = document.getElementById("catalogo-lote-form");
const catalogoLoteServicio = document.getElementById("catalogo-lote-servicio");
const catalogoLoteMaterial = document.getElementById("catalogo-lote-material");
const catalogoLoteArchivos = document.getElementById("catalogo-lote-archivos");
const catalogoLoteProgreso = document.getElementById("catalogo-lote-progreso");
const catalogoLoteEstado = document.getElementById("catalogo-lote-estado");
const catalogoLoteBtn = document.getElementById("catalogo-lote-btn");
const catalogoUrlsForm = document.getElementById("catalogo-urls-form");
const catalogoUrlsServicio = document.getElementById("catalogo-urls-servicio");
const catalogoUrlsMaterial = document.getElementById("catalogo-urls-material");
const catalogoUrlsInput = document.getElementById("catalogo-urls-input");
const catalogoUrlsBtn = document.getElementById("catalogo-urls-btn");
const catalogoAdminFiltroServicio = document.getElementById("catalogo-admin-filtro-servicio");
const catalogoAdminGrid = document.getElementById("catalogo-admin-grid");
const catalogoAdminVacio = document.getElementById("catalogo-admin-vacio");
const catalogoAdminResumen = document.getElementById("catalogo-admin-resumen");

function normalizarServicioYMaterial(servicioRaw, materialRaw = "") {
	const srv = String(servicioRaw || "").trim();
	let material = MATERIALES_CATALOGO.includes(materialRaw) ? materialRaw : "";
	if (srv === "Jelly") return { servicio: "Jellytips", material };
	if (srv === "Láser") return { servicio: "Laser", material };
	if (srv === "Acrílico") return { servicio: "Esculpido", material: material || "Acrílico" };
	return {
		servicio: SERVICIOS_CATALOGO.includes(srv) ? srv : "Softgel",
		material
	};
}

let catalogoDisenos = [];
let cancelarCatalogo = null;
let imgbbApiKey = "";
let subidaCatalogoEnCurso = false;

function actualizarEstadoImgBB() {
	if (!catalogoImgbbEstado) return;
	if (imgbbApiKey) {
		catalogoImgbbEstado.textContent = "✅ API Key de ImgBB configurada (subida externa activa).";
		catalogoImgbbEstado.classList.remove("es-error");
	} else {
		catalogoImgbbEstado.textContent = `Sin API Key: modo respaldo Firestore (máx. ${LIMITE_RESPALDO_FIRESTORE_CATALOGO} diseños).`;
		catalogoImgbbEstado.classList.remove("es-error");
	}
}

async function cargarConfigImgBB() {
	if (!esAdministradora()) return;
	try {
		const snap = await getDoc(imgbbConfigRef);
		imgbbApiKey = snap.exists() && typeof snap.data().apiKey === "string"
			? snap.data().apiKey.trim()
			: "";
		if (catalogoImgbbKeyInput) {
			catalogoImgbbKeyInput.value = "";
			catalogoImgbbKeyInput.placeholder = imgbbApiKey
				? "API Key guardada (escribe una nueva para reemplazar)"
				: "Pega tu API Key de ImgBB";
		}
		actualizarEstadoImgBB();
	} catch (error) {
		console.error("No se pudo cargar la configuración de ImgBB.", error);
		if (catalogoImgbbEstado) {
			catalogoImgbbEstado.textContent = "No se pudo consultar config_privada/imgbb.";
			catalogoImgbbEstado.classList.add("es-error");
		}
	}
}

if (catalogoImgbbForm) {
	catalogoImgbbForm.addEventListener("submit", async (evento) => {
		evento.preventDefault();
		const sesion = validarSesionAdmin();
		if (!sesion.ok) {
			catalogoImgbbEstado.textContent = sesion.mensaje;
			catalogoImgbbEstado.classList.add("es-error");
			return;
		}
		const nuevaKey = (catalogoImgbbKeyInput?.value || "").trim();
		if (!nuevaKey) {
			catalogoImgbbEstado.textContent = "Ingresa una API Key válida de ImgBB.";
			catalogoImgbbEstado.classList.add("es-error");
			return;
		}
		try {
			await setDoc(imgbbConfigRef, {
				apiKey: nuevaKey,
				actualizadaEn: serverTimestamp()
			}, { merge: true });
			imgbbApiKey = nuevaKey;
			catalogoImgbbKeyInput.value = "";
			catalogoImgbbKeyInput.placeholder = "API Key guardada (escribe una nueva para reemplazar)";
			actualizarEstadoImgBB();
		} catch (error) {
			console.error("No se pudo guardar la API Key de ImgBB.", error);
			catalogoImgbbEstado.textContent = mensajePermisoDenegadoCita(error, "guardar la API Key de ImgBB");
			catalogoImgbbEstado.classList.add("es-error");
		}
	});
}

function comprimirImagenCatalogo(archivo, maxAncho = 900, calidad = 0.78) {
	return new Promise((resolve, reject) => {
		if (!archivo || !archivo.type.startsWith("image/")) {
			reject(new Error("Selecciona solo archivos de imagen válidos."));
			return;
		}
		const url = URL.createObjectURL(archivo);
		const imagen = new Image();
		imagen.onload = () => {
			try {
				let ancho = imagen.naturalWidth || imagen.width;
				let alto = imagen.naturalHeight || imagen.height;
				if (!ancho || !alto) {
					reject(new Error("No se pudieron leer las dimensiones de la imagen."));
					return;
				}
				if (ancho > maxAncho) {
					alto = Math.max(1, Math.round((alto * maxAncho) / ancho));
					ancho = maxAncho;
				}
				const canvas = document.createElement("canvas");
				canvas.width = ancho;
				canvas.height = alto;
				const ctx = canvas.getContext("2d");
				if (!ctx) {
					reject(new Error("No se pudo inicializar el lienzo de compresión."));
					return;
				}
				ctx.drawImage(imagen, 0, 0, ancho, alto);
				let dataUrl = canvas.toDataURL("image/webp", calidad);
				if (!dataUrl.startsWith("data:image/webp")) {
					dataUrl = canvas.toDataURL("image/jpeg", calidad);
				}
				resolve(dataUrl);
			} catch (error) {
				reject(error);
			} finally {
				URL.revokeObjectURL(url);
			}
		};
		imagen.onerror = () => {
			URL.revokeObjectURL(url);
			reject(new Error(`No se pudo cargar la imagen ${archivo.name || ""}.`));
		};
		imagen.src = url;
	});
}

async function subirImagenAImgBB(dataUrl, nombre) {
	const base64Puro = dataUrl.split(",")[1] || "";
	const formData = new FormData();
	formData.append("image", base64Puro);
	if (nombre) formData.append("name", nombre);
	const respuesta = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(imgbbApiKey)}`, {
		method: "POST",
		body: formData
	});
	if (!respuesta.ok) {
		throw new Error(`ImgBB respondió con error (${respuesta.status}).`);
	}
	const json = await respuesta.json();
	const urlFinal = json?.data?.display_url || json?.data?.url;
	if (!json?.success || !urlFinal) {
		throw new Error(json?.error?.message || "ImgBB no devolvió una URL válida.");
	}
	return urlFinal;
}

if (catalogoLoteForm) {
	catalogoLoteForm.addEventListener("submit", async (evento) => {
		evento.preventDefault();
		if (subidaCatalogoEnCurso) return;
		const sesion = validarSesionAdmin();
		if (!sesion.ok) {
			catalogoCargaMensaje.textContent = sesion.mensaje;
			catalogoCargaMensaje.classList.add("es-error");
			return;
		}
		const archivos = [...(catalogoLoteArchivos?.files || [])];
		if (!archivos.length) {
			catalogoCargaMensaje.textContent = "Selecciona al menos una imagen para subir.";
			catalogoCargaMensaje.classList.add("es-error");
			return;
		}
		if (archivos.length > LIMITE_LOTE_CATALOGO) {
			catalogoCargaMensaje.textContent = `Puedes subir hasta ${LIMITE_LOTE_CATALOGO} fotos por tanda (seleccionaste ${archivos.length}).`;
			catalogoCargaMensaje.classList.add("es-error");
			return;
		}
		if (!imgbbApiKey && (catalogoDisenos.length + archivos.length) > LIMITE_RESPALDO_FIRESTORE_CATALOGO) {
			catalogoCargaMensaje.textContent = `Sin API Key de ImgBB el respaldo en Firestore tiene un tope de ${LIMITE_RESPALDO_FIRESTORE_CATALOGO} diseños. Configura ImgBB o elimina diseños anteriores.`;
			catalogoCargaMensaje.classList.add("es-error");
			return;
		}

		subidaCatalogoEnCurso = true;
		catalogoLoteBtn.disabled = true;
		catalogoLoteProgreso.hidden = false;
		catalogoLoteProgreso.value = 0;
		catalogoCargaMensaje.textContent = "";
		catalogoCargaMensaje.classList.remove("es-error");

		const servicio = catalogoLoteServicio?.value || "Softgel";
		const material = catalogoLoteMaterial?.value || "";
		let subidas = 0;
		let fallidas = 0;
		try {
			for (let indice = 0; indice < archivos.length; indice += 1) {
				const archivo = archivos[indice];
				const nombreBase = (archivo.name || "").replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() || `Diseño ${servicio}`;
				catalogoLoteEstado.textContent = `Procesando ${indice + 1} de ${archivos.length}: ${archivo.name}`;
				try {
					const dataUrl = imgbbApiKey
						? await comprimirImagenCatalogo(archivo, 900, 0.78)
						: await comprimirImagenCatalogo(archivo, 600, 0.68);
					const urlImagen = imgbbApiKey
						? await subirImagenAImgBB(dataUrl, nombreBase)
						: dataUrl;
					await addDoc(catalogoDisenosRef, {
						nombre: nombreBase.slice(0, 80),
						servicio,
						material,
						urlImagen,
						urlVideo: "",
						visible: true,
						origen: imgbbApiKey ? "imgbb" : "firestore",
						creadoEn: serverTimestamp(),
						actualizadoEn: serverTimestamp()
					});
					subidas += 1;
				} catch (error) {
					console.error("Error al subir diseño:", archivo.name, error);
					fallidas += 1;
				}
				catalogoLoteProgreso.value = Math.round(((indice + 1) / archivos.length) * 100);
			}
			catalogoLoteArchivos.value = "";
			catalogoLoteEstado.textContent = `Completado: ${subidas} subidas${fallidas ? `, ${fallidas} con error` : ""}.`;
			catalogoCargaMensaje.textContent = subidas
				? `✅ Se agregaron ${subidas} ${subidas === 1 ? "diseño" : "diseños"} al catálogo.`
				: "No se pudo subir ninguna imagen.";
			catalogoCargaMensaje.classList.toggle("es-error", subidas === 0);
		} finally {
			subidaCatalogoEnCurso = false;
			catalogoLoteBtn.disabled = false;
		}
	});
}

if (catalogoUrlsForm) {
	catalogoUrlsForm.addEventListener("submit", async (evento) => {
		evento.preventDefault();
		const sesion = validarSesionAdmin();
		if (!sesion.ok) {
			catalogoCargaMensaje.textContent = sesion.mensaje;
			catalogoCargaMensaje.classList.add("es-error");
			return;
		}
		const lineas = (catalogoUrlsInput?.value || "")
			.split(/\r?\n/)
			.map((l) => l.trim())
			.filter(Boolean);
		if (!lineas.length) {
			catalogoCargaMensaje.textContent = "Pega al menos un enlace directo de imagen.";
			catalogoCargaMensaje.classList.add("es-error");
			return;
		}
		const urlsValidas = lineas.filter((u) => /^https?:\/\/.+/i.test(u));
		if (!urlsValidas.length) {
			catalogoCargaMensaje.textContent = "Ningún enlace tiene formato http(s):// válido.";
			catalogoCargaMensaje.classList.add("es-error");
			return;
		}
		catalogoUrlsBtn.disabled = true;
		const servicio = catalogoUrlsServicio?.value || "Softgel";
		const material = catalogoUrlsMaterial?.value || "";
		try {
			const batch = writeBatch(db);
			urlsValidas.forEach((urlImagen, idx) => {
				const ref = doc(catalogoDisenosRef);
				batch.set(ref, {
					nombre: `Diseño ${servicio} #${catalogoDisenos.length + idx + 1}`,
					servicio,
					material,
					urlImagen,
					urlVideo: "",
					visible: true,
					origen: "enlace",
					creadoEn: serverTimestamp(),
					actualizadoEn: serverTimestamp()
				});
			});
			await batch.commit();
			catalogoUrlsInput.value = "";
			catalogoCargaMensaje.textContent = `✅ Se importaron ${urlsValidas.length} ${urlsValidas.length === 1 ? "enlace" : "enlaces"} al catálogo.`;
			catalogoCargaMensaje.classList.remove("es-error");
		} catch (error) {
			console.error("No se pudieron importar los enlaces.", error);
			catalogoCargaMensaje.textContent = mensajePermisoDenegadoCita(error, "importar enlaces al catálogo");
			catalogoCargaMensaje.classList.add("es-error");
		} finally {
			catalogoUrlsBtn.disabled = false;
		}
	});
}

function renderizarCatalogoAdmin() {
	if (!catalogoAdminGrid || !catalogoAdminVacio) return;
	const filtroServicio = catalogoAdminFiltroServicio?.value || "";
	const filtrados = catalogoDisenos.filter((item) => {
		const norm = normalizarServicioYMaterial(item.servicio, item.material);
		return !filtroServicio || norm.servicio === filtroServicio || item.servicio === filtroServicio;
	});

	if (catalogoAdminResumen) {
		const visibles = catalogoDisenos.filter((d) => d.visible !== false).length;
		catalogoAdminResumen.textContent = `${catalogoDisenos.length} ${catalogoDisenos.length === 1 ? "diseño" : "diseños"} (${visibles} visibles en vitrina)`;
	}

	catalogoAdminGrid.replaceChildren();
	if (!filtrados.length) {
		catalogoAdminVacio.textContent = catalogoDisenos.length
			? "No hay diseños para el servicio seleccionado."
			: "Todavía no hay diseños en el catálogo.";
		catalogoAdminVacio.hidden = false;
		return;
	}
	catalogoAdminVacio.hidden = true;

	for (const item of filtrados) {
		const norm = normalizarServicioYMaterial(item.servicio, item.material);
		const card = document.createElement("article");
		card.className = `catalogo-admin-card${item.visible === false ? " esta-oculto" : ""}`;

		const img = document.createElement("img");
		img.className = "catalogo-admin-img";
		img.src = item.urlImagen || "";
		img.alt = item.nombre || "Diseño MayNails";
		img.loading = "lazy";

		const cuerpo = document.createElement("div");
		cuerpo.className = "catalogo-admin-cuerpo";

		const inputNombre = document.createElement("input");
		inputNombre.type = "text";
		inputNombre.maxLength = 80;
		inputNombre.value = item.nombre || "";
		inputNombre.placeholder = "Nombre del diseño";
		inputNombre.setAttribute("aria-label", "Nombre del diseño");

		const selectServicio = document.createElement("select");
		selectServicio.setAttribute("aria-label", "Servicio o técnica vinculada");
		for (const srv of SERVICIOS_CATALOGO) {
			selectServicio.add(new Option(srv, srv));
		}
		selectServicio.value = norm.servicio;

		const selectMaterial = document.createElement("select");
		selectMaterial.setAttribute("aria-label", "Material opcional");
		selectMaterial.add(new Option("Material: Sin especificar", ""));
		for (const mat of MATERIALES_CATALOGO) {
			selectMaterial.add(new Option(mat, mat));
		}
		selectMaterial.value = norm.material;

		const inputVideo = document.createElement("input");
		inputVideo.type = "url";
		inputVideo.value = item.urlVideo || "";
		inputVideo.placeholder = "Enlace de video Reel/TikTok/Short (opcional)";
		inputVideo.setAttribute("aria-label", "Enlace de video");

		const toggleLabel = document.createElement("label");
		toggleLabel.className = "catalogo-admin-visible";
		const checkVisible = document.createElement("input");
		checkVisible.type = "checkbox";
		checkVisible.checked = item.visible !== false;
		const textoVisible = document.createElement("span");
		textoVisible.textContent = checkVisible.checked ? "Visible en vitrina" : "Oculto";
		checkVisible.addEventListener("change", () => {
			textoVisible.textContent = checkVisible.checked ? "Visible en vitrina" : "Oculto";
		});
		toggleLabel.append(checkVisible, textoVisible);

		const acciones = document.createElement("div");
		acciones.className = "catalogo-admin-acciones";

		const btnGuardar = document.createElement("button");
		btnGuardar.type = "button";
		btnGuardar.className = "caja-exportar";
		btnGuardar.textContent = "Guardar";
		btnGuardar.addEventListener("click", async () => {
			const sesion = validarSesionAdmin();
			if (!sesion.ok) {
				catalogoCargaMensaje.textContent = sesion.mensaje;
				catalogoCargaMensaje.classList.add("es-error");
				return;
			}
			btnGuardar.disabled = true;
			btnGuardar.textContent = "Guardando…";
			try {
				await updateDoc(doc(db, "catalogo_disenos", item.id), {
					nombre: inputNombre.value.trim() || `Diseño ${selectServicio.value}`,
					servicio: selectServicio.value,
					material: selectMaterial.value,
					urlVideo: inputVideo.value.trim(),
					visible: checkVisible.checked,
					actualizadoEn: serverTimestamp()
				});
				btnGuardar.textContent = "✓ Guardado";
				window.setTimeout(() => {
					btnGuardar.textContent = "Guardar";
					btnGuardar.disabled = false;
				}, 1500);
			} catch (error) {
				console.error("No se pudo actualizar el diseño.", error);
				btnGuardar.textContent = "Guardar";
				btnGuardar.disabled = false;
				catalogoCargaMensaje.textContent = mensajePermisoDenegadoCita(error, "actualizar el diseño");
				catalogoCargaMensaje.classList.add("es-error");
			}
		});

		const btnEliminar = document.createElement("button");
		btnEliminar.type = "button";
		btnEliminar.className = "caja-cita-eliminar";
		btnEliminar.textContent = "Eliminar";
		btnEliminar.addEventListener("click", async () => {
			const sesion = validarSesionAdmin();
			if (!sesion.ok) {
				catalogoCargaMensaje.textContent = sesion.mensaje;
				catalogoCargaMensaje.classList.add("es-error");
				return;
			}
			if (!window.confirm(`¿Eliminar el diseño "${inputNombre.value || item.nombre}" del catálogo?`)) return;
			btnEliminar.disabled = true;
			try {
				await deleteDoc(doc(db, "catalogo_disenos", item.id));
			} catch (error) {
				console.error("No se pudo eliminar el diseño.", error);
				btnEliminar.disabled = false;
				catalogoCargaMensaje.textContent = mensajePermisoDenegadoCita(error, "eliminar el diseño");
				catalogoCargaMensaje.classList.add("es-error");
			}
		});

		acciones.append(btnGuardar, btnEliminar);
		cuerpo.append(inputNombre, selectServicio, selectMaterial, inputVideo, toggleLabel, acciones);
		card.append(img, cuerpo);
		catalogoAdminGrid.append(card);
	}
}

function escucharCatalogoDisenos(usuario) {
	if (cancelarCatalogo) cancelarCatalogo();
	cancelarCatalogo = onSnapshot(catalogoDisenosRef, (snapshot) => {
		if (!usuarioActual || usuarioActual.uid !== usuario.uid) return;
		catalogoDisenos = snapshot.docs
			.map((documento) => ({ id: documento.id, ...documento.data() }))
			.sort((a, b) => timestampMs(b.creadoEn) - timestampMs(a.creadoEn));
		renderizarCatalogoAdmin();
	}, (error) => {
		console.error("No se pudo escuchar catalogo_disenos.", error);
		if (catalogoCargaMensaje) {
			catalogoCargaMensaje.textContent = "No se pudo cargar el catálogo desde Firestore.";
			catalogoCargaMensaje.classList.add("es-error");
		}
	});
}

if (catalogoAdminFiltroServicio) {
	catalogoAdminFiltroServicio.addEventListener("change", renderizarCatalogoAdmin);
}

// === MINI-BARRA LATERAL MÓVIL NO INVASIVA CON INTERSECTIONOBSERVER ===
const adminMobileRail = document.getElementById("admin-mobile-rail");
const adminRailFab = document.getElementById("admin-rail-fab");
const adminRailBackdrop = document.getElementById("admin-rail-backdrop");
const adminRailCerrar = document.getElementById("admin-rail-cerrar");
const adminPestanasBar = document.querySelector(".admin-pestanas");
let pestanasVisiblesEnViewport = true;

function abrirRailMovil() {
	if (!adminMobileRail) return;
	adminMobileRail.classList.add("is-open");
	adminMobileRail.setAttribute("aria-hidden", "false");
	if (adminRailBackdrop) adminRailBackdrop.hidden = false;
	if (adminRailFab) adminRailFab.setAttribute("aria-expanded", "true");
}

function cerrarRailMovil() {
	if (!adminMobileRail) return;
	adminMobileRail.classList.remove("is-open");
	adminMobileRail.setAttribute("aria-hidden", "true");
	if (adminRailBackdrop) adminRailBackdrop.hidden = true;
	if (adminRailFab) adminRailFab.setAttribute("aria-expanded", "false");
}

function sincronizarBotonFlotanteMovil() {
	if (!adminRailFab) return;
	const esMovil = window.innerWidth <= 768;
	const mostrarFab = Boolean(usuarioActual) && esMovil && !pestanasVisiblesEnViewport;
	adminRailFab.classList.toggle("is-visible", mostrarFab);
	if (!mostrarFab) cerrarRailMovil();
}

if (adminPestanasBar && "IntersectionObserver" in window) {
	const observerPestanas = new IntersectionObserver((entries) => {
		for (const entry of entries) {
			pestanasVisiblesEnViewport = entry.isIntersecting;
			sincronizarBotonFlotanteMovil();
		}
	}, {
		root: null,
		threshold: 0
	});
	observerPestanas.observe(adminPestanasBar);
}

if (adminRailFab) {
	adminRailFab.addEventListener("click", () => {
		if (adminMobileRail?.classList.contains("is-open")) {
			cerrarRailMovil();
		} else {
			abrirRailMovil();
		}
	});
}

if (adminRailCerrar) {
	adminRailCerrar.addEventListener("click", cerrarRailMovil);
}

if (adminRailBackdrop) {
	adminRailBackdrop.addEventListener("click", cerrarRailMovil);
}

for (const railBtn of document.querySelectorAll("[data-rail-tab]")) {
	railBtn.addEventListener("click", () => {
		const destino = railBtn.dataset.railTab;
		if (!destino) return;
		seleccionarPestana(destino);
		cerrarRailMovil();
		const targetEl = adminPestanasBar || app;
		if (targetEl) {
			targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
		} else {
			window.scrollTo({ top: 0, behavior: "smooth" });
		}
	});
}

window.addEventListener("resize", sincronizarBotonFlotanteMovil, { passive: true });