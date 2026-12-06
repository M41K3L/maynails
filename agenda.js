import { db } from "./firebase-config.js";
import {
	collection,
	doc,
	getDocs,
	query,
	runTransaction,
	serverTimestamp,
	where
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const EMAILJS_SERVICE_ID = "service_j43z63s";
const EMAILJS_TEMPLATE_ID = "template_uj5rara";
const EMAILJS_PUBLIC_KEY = "vsuRicFwrzOHSbliL";
const ADMIN_EMAIL = "mayracmarin25@gmail.com";
const citasRef = collection(db, "citas");
const configRef = collection(db, "config_agenda");
const ocupacionRef = collection(db, "agenda_ocupacion");
const formulario = document.getElementById("agenda-form");
const titularNombreInput = formulario.querySelector("[name='nombre']");
const titularTelefonoInput = formulario.querySelector("[name='telefono']");
const fechaInput = document.getElementById("fecha-cita");
const horaInput = document.getElementById("hora-cita");
const modalidadInput = document.getElementById("modalidad-servicio");
const domicilioCampos = document.getElementById("domicilio-campos");
const zonaDomicilioInput = document.getElementById("zona-domicilio");
const direccionDomicilioInput = document.getElementById("direccion-domicilio");
const referidasLista = document.getElementById("referidas-lista");
const tiempoTotal = document.getElementById("tiempo-total");
const disponibilidadMensaje = document.getElementById("agenda-disponibilidad");
const agendaMensaje = document.getElementById("agenda-mensaje");
const enlacesCalendario = document.getElementById("agenda-enlaces-calendario");
const googleCalendarLink = document.getElementById("agenda-google-calendar");
const descargarIcsLink = document.getElementById("agenda-descargar-ics");
const resumenConfirmacion = document.getElementById("agenda-resumen-confirmacion");
const confirmacionWhatsapp = document.getElementById("confirmacion-whatsapp");
const linkConfirmacionWhatsapp = document.getElementById("link-confirmacion-whatsapp");
const submitButton = document.getElementById("reservar-cita");
const EMAILS_CITAS_ENVIADOS_KEY = "maynails-correos-citas-enviados";
const SERVICIOS_OFICIALES = [
	{ nombre: "Manicure", zona: "manos", etiqueta: "Manicure" },
	{ nombre: "Nivelación", zona: "manos", etiqueta: "Nivelación (técnica)" },
	{ nombre: "Softgel", zona: "manos", etiqueta: "Softgel" },
	{ nombre: "Jellytips", zona: "manos", etiqueta: "Jellytips" },
	{ nombre: "Dual", zona: "manos", etiqueta: "Dual (técnica)" },
	{ nombre: "Esculpido", zona: "manos", etiqueta: "Esculpido (técnica)" },
	{ nombre: "Pedicure", zona: "pies", etiqueta: "Pedicure" },
	{ nombre: "Quiropedia", zona: "pies", etiqueta: "Quiropedia" },
	{ nombre: "Uñas adicional", zona: "manos", etiqueta: "Uñas adicional" },
	{ nombre: "Retiro", zona: "manos", etiqueta: "Retiro" },
	{ nombre: "Laser", zona: "pies", etiqueta: "Laser" }
];
const SERVICIOS_MANOS = new Set(["Manicure", "Nivelación", "Softgel", "Jellytips", "Dual", "Esculpido", "Uñas adicional", "Retiro", "Jelly", "Acrílico"]);
const SERVICIOS_PIES = new Set(["Pedicure", "Quiropedia", "Laser", "Láser"]);
const TECNICAS_CON_MATERIAL = new Set(["Nivelación", "Dual", "Esculpido"]);
const MATERIALES_OFICIALES = ["Base rubber", "Gel", "Acrílico", "Poligel"];
const parametrosCatalogo = new URLSearchParams(window.location.search);
const seleccionCatalogo = parametrosCatalogo.get("servicio") || parametrosCatalogo.get("estilo");
const materialCatalogo = parametrosCatalogo.get("material") || "";
let duracionTotal = 0;
let duracionServiciosBase = 0;
let minutosTraslado = 0;
let cargaDisponibilidad = 0;
let horaSeleccionada = "";
let enviandoCita = false;
const correosCitasEnviados = new Set();

try {
	const idsEnviados = JSON.parse(sessionStorage.getItem(EMAILS_CITAS_ENVIADOS_KEY) || "[]");
	if (Array.isArray(idsEnviados)) {
		for (const citaId of idsEnviados) {
			if (typeof citaId === "string" && citaId) correosCitasEnviados.add(citaId);
		}
	}
} catch (error) {
	console.error("No se pudo recuperar el registro de correos de citas de esta sesión.", error);
}

function registrarCorreoCitaEnviado(citaId) {
	correosCitasEnviados.add(citaId);
	try {
		sessionStorage.setItem(EMAILS_CITAS_ENVIADOS_KEY, JSON.stringify([...correosCitasEnviados]));
	} catch (error) {
		console.error("No se pudo persistir el registro del correo de la cita.", error);
	}
}

function liberarBloqueoReserva() {
	enviandoCita = false;
	submitButton.disabled = false;
}

async function enviarCorreoDirecto(parametros, destinatario = "la administradora") {
	const payload = {
		service_id: EMAILJS_SERVICE_ID,
		template_id: EMAILJS_TEMPLATE_ID,
		user_id: EMAILJS_PUBLIC_KEY,
		template_params: parametros
	};

	try {
		const respuesta = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(payload)
		});
		const textoRespuesta = await respuesta.text();
		if (respuesta.ok) {
			console.log(`[EmailJS] Notificación enviada con éxito a ${destinatario} (HTTP ${respuesta.status}):`, textoRespuesta);
		} else {
			console.error(`[EmailJS] Error HTTP ${respuesta.status} enviando a ${destinatario}:`, textoRespuesta);
		}
	} catch (error) {
		console.error(`[EmailJS] Error de conexión enviando notificación a ${destinatario}:`, error);
	}
}

function escaparIcs(valor) {
	return String(valor || "")
		.replace(/\\/g, "\\\\")
		.replace(/\r?\n/g, "\\n")
		.replace(/,/g, "\\,")
		.replace(/;/g, "\\;");
}

function fechaIcs(fecha) {
	return fecha.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function crearEnlacesCalendario({ fecha, hora, duracion, nombre, telefono, servicios, acompanantes, notas, modalidad, zonaDomicilio, direccionDomicilio }) {
	const [anio, mes, dia] = fecha.split("-").map(Number);
	const [horas, minutos] = hora.split(":").map(Number);
	const inicio = new Date(anio, mes - 1, dia, horas, minutos);
	const fin = new Date(inicio.getTime() + duracion * 60000);
	if (!Number.isFinite(inicio.getTime()) || !Number.isFinite(fin.getTime()) || duracion <= 0) {
		throw new Error("No se pudo calcular la fecha y duración del evento.");
	}
	const fechasGoogle = `${fechaIcs(inicio)}/${fechaIcs(fin)}`;
	const details = [
		`Clienta: ${nombre}`,
		`Teléfono: ${telefono || "No indicado"}`,
		`Servicios: ${servicios}`,
		`Duración: ${formatoDuracion(duracion)}`,
		`Modalidad: ${modalidad === "domicilio" ? `Servicio a domicilio · ${zonaDomicilio}` : "En el estudio (MayNails Studio)"}`,
		direccionDomicilio ? `Dirección: ${direccionDomicilio}` : "",
		"Toda cancelación o reprogramación debe realizarse con al menos 24 horas de anticipación.",
		`Acompañantes: ${acompanantes || "Ninguna"}`,
		notas ? `Notas: ${notas}` : ""
	].filter(Boolean).join("\n");
	const googleUrl = [
		"https://calendar.google.com/calendar/render?action=TEMPLATE",
		`&text=${encodeURIComponent("Cita en MayNails Studio")}`,
		`&dates=${encodeURIComponent(fechasGoogle)}`,
		`&details=${encodeURIComponent(details)}`
	].join("");
	const ics = [
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//MayNails Studio//Agenda//ES",
		"BEGIN:VEVENT",
		`UID:maynails-${Date.now()}@maynails.studio`,
		`DTSTAMP:${fechaIcs(new Date())}`,
		`DTSTART:${fechaIcs(inicio)}`,
		`DTEND:${fechaIcs(fin)}`,
		"SUMMARY:Cita en MayNails Studio",
		`DESCRIPTION:${escaparIcs(details)}`,
		"END:VEVENT",
		"END:VCALENDAR"
	].join("\r\n");
	return {
		google_calendar_url: googleUrl,
		ics_data_url: `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`
	};
}

function mostrarEnlacesCalendario(enlaces) {
	googleCalendarLink.href = enlaces.google_calendar_url;
	descargarIcsLink.href = enlaces.ics_data_url;
	enlacesCalendario.hidden = false;
}

function fechaLocal() {
	const ahora = new Date();
	return new Date(ahora.getTime() - ahora.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function minutosDeHora(hora) {
	const [horas, minutos] = hora.split(":").map(Number);
	return horas * 60 + minutos;
}

function horaTexto(minutos) {
	return `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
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

function mostrarMensaje(elemento, texto, esError = false) {
	elemento.textContent = texto;
	elemento.classList.toggle("es-error", esError);
}

function leerServicios(elemento) {
	const selector = elemento === formulario
		? "[name='serviciosTitular']:checked"
		: ".agenda-servicios input[type='checkbox']:checked";
	return [...elemento.querySelectorAll(selector)].map((input) => input.value);
}

function duracionServicios(servicios) {
	const manos = servicios.some((servicio) => SERVICIOS_MANOS.has(servicio));
	const pies = servicios.some((servicio) => SERVICIOS_PIES.has(servicio));
	if (manos && pies) return 180;
	return manos || pies ? 90 : 0;
}

function tipoServicios(servicios) {
	const manos = servicios.some((servicio) => SERVICIOS_MANOS.has(servicio));
	const pies = servicios.some((servicio) => SERVICIOS_PIES.has(servicio));
	if (manos && pies) return "Ambas (Manos y Pies)";
	if (manos) return "Manos";
	if (pies) return "Pies";
	return "Pendiente de selección";
}

function formatoDuracion(minutos) {
	const horas = Math.floor(minutos / 60);
	const resto = minutos % 60;
	return `${horas} ${horas === 1 ? "hora" : "horas"} y ${resto} minutos`;
}

function normalizarTelefonoVE(rawTelefono) {
	const entrada = String(rawTelefono || "").trim();
	if (!entrada) return "";
	const empiezaConMas = entrada.startsWith("+");
	let digitos = entrada.replace(/\D/g, "");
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

function personasDeReserva() {
	const personas = [{
		nombre: titularNombreInput.value.trim(),
		telefono: normalizarTelefonoVE(titularTelefonoInput.value),
		servicios: leerServicios(formulario)
	}];
	for (const elemento of referidasLista.querySelectorAll(".agenda-acompanante")) {
		personas.push({
			nombre: elemento.querySelector("[name='nombre']").value.trim(),
			telefono: normalizarTelefonoVE(elemento.querySelector("[name='telefono']").value),
			servicios: leerServicios(elemento)
		});
	}
	return personas;
}

function construirHtmlServicios(nameAttr = "") {
	const attrName = nameAttr ? ` name="${nameAttr}"` : "";
	const manosSistemas = SERVICIOS_OFICIALES.slice(0, 6);
	const piesComplementos = SERVICIOS_OFICIALES.slice(6);
	const renderGrupo = (lista) => lista.map((s) =>
		`<label><input type="checkbox"${attrName} value="${s.nombre}" data-zona="${s.zona}"> ${s.etiqueta}</label>`
	).join("\n");
	return `
		<strong class="agenda-servicio-seccion">Manos y Sistemas</strong>
		${renderGrupo(manosSistemas)}
		<strong class="agenda-servicio-seccion">Pies y Complementos</strong>
		${renderGrupo(piesComplementos)}
	`;
}

const titularServiciosContenedor = formulario.querySelector(".agenda-servicios");
const titularResumenServicios = document.getElementById("servicios-titular-resumen");
let materialTecnicaWrap = null;
let materialTecnicaSelect = null;

if (titularServiciosContenedor) {
	titularServiciosContenedor.innerHTML = construirHtmlServicios("serviciosTitular");
}

if (titularResumenServicios) {
	materialTecnicaWrap = document.createElement("div");
	materialTecnicaWrap.id = "material-tecnica-wrap";
	materialTecnicaWrap.className = "agenda-material-wrap";
	materialTecnicaWrap.hidden = true;
	const labelMat = document.createElement("label");
	labelMat.htmlFor = "material-tecnica-select";
	labelMat.textContent = "Material para la técnica (opcional)";
	materialTecnicaSelect = document.createElement("select");
	materialTecnicaSelect.id = "material-tecnica-select";
	materialTecnicaSelect.name = "materialTecnica";
	materialTecnicaSelect.add(new Option("A definir en el estudio", ""));
	for (const mat of MATERIALES_OFICIALES) {
		materialTecnicaSelect.add(new Option(mat, mat));
	}
	labelMat.append(materialTecnicaSelect);
	materialTecnicaWrap.append(labelMat);
	titularResumenServicios.insertAdjacentElement("afterend", materialTecnicaWrap);
}

function actualizarVisibilidadMaterial() {
	if (!materialTecnicaWrap || !materialTecnicaSelect) return;
	const serviciosTitular = leerServicios(formulario);
	const requiereMaterial = serviciosTitular.some((s) => TECNICAS_CON_MATERIAL.has(s));
	materialTecnicaWrap.hidden = !requiereMaterial;
	if (!requiereMaterial) materialTecnicaSelect.value = "";
}

function actualizarDuracion() {
	actualizarVisibilidadMaterial();
	const personas = personasDeReserva();
	duracionServiciosBase = personas.reduce((total, persona) => total + duracionServicios(persona.servicios), 0);
	minutosTraslado = modalidadInput.value === "domicilio"
		? Number(zonaDomicilioInput.selectedOptions[0]?.dataset.minutos || 0)
		: 0;
	duracionTotal = duracionServiciosBase + minutosTraslado;
	document.getElementById("servicios-titular-resumen").textContent = `Servicio: ${tipoServicios(personas[0].servicios)}.`;
	for (const [indice, elemento] of [...referidasLista.querySelectorAll(".agenda-acompanante")].entries()) {
		elemento.querySelector(".agenda-resumen-persona").textContent = `Servicio: ${tipoServicios(personas[indice + 1].servicios)}.`;
	}
	tiempoTotal.textContent = `Tiempo total reservado${minutosTraslado ? " (incluye traslado de ida y vuelta)" : ""}: ${formatoDuracion(duracionTotal)}`;
	actualizarDisponibilidad();
}

function actualizarModalidadDomicilio() {
	const esDomicilio = modalidadInput.value === "domicilio";
	domicilioCampos.hidden = !esDomicilio;
	zonaDomicilioInput.disabled = !esDomicilio;
	direccionDomicilioInput.disabled = !esDomicilio;
	zonaDomicilioInput.required = esDomicilio;
	direccionDomicilioInput.required = esDomicilio;
	if (!esDomicilio) {
		zonaDomicilioInput.value = "";
		direccionDomicilioInput.value = "";
	}
	actualizarDuracion();
}

function agregarAcompanante() {
	const tarjeta = document.createElement("fieldset");
	tarjeta.className = "agenda-grupo agenda-acompanante";
	tarjeta.innerHTML = `
		<legend>Acompañante</legend>
		<div class="agenda-campos">
			<label>Nombre y apellido
				<input name="nombre" type="text" maxlength="100" autocomplete="off" required>
			</label>
			<label>Teléfono
				<input name="telefono" type="tel" inputmode="tel" maxlength="20" autocomplete="off">
				<small>Opcional si desea acumular sus propios sellos</small>
			</label>
		</div>
		<p class="agenda-ayuda">Selecciona los servicios que se realizará.</p>
		<div class="agenda-servicios">
			${construirHtmlServicios()}
		</div>
		<p class="agenda-ayuda agenda-resumen-persona">Servicio: pendiente de selección.</p>
		<button class="agenda-quitar" type="button">Quitar acompañante</button>`;
	tarjeta.querySelector(".agenda-quitar").addEventListener("click", () => {
		tarjeta.remove();
		actualizarDuracion();
	});
	tarjeta.querySelector("[name='telefono']").addEventListener("blur", (evento) => {
		const telefono = normalizarTelefonoVE(evento.currentTarget.value);
		if (telefono) evento.currentTarget.value = telefono;
	});
	referidasLista.append(tarjeta);
	tarjeta.querySelector("[name='nombre']").focus();
	actualizarDuracion();
}

function hayCruce(inicio, fin, intervalos) {
	return intervalos.some((intervalo) => inicio < intervalo.fin && fin > intervalo.inicio);
}

async function actualizarDisponibilidad() {
	const solicitud = ++cargaDisponibilidad;
	const fecha = fechaInput.value;
	const horaPrevia = horaInput.value || horaSeleccionada;
	horaInput.replaceChildren(new Option("Selecciona fecha y servicios", ""));
	horaInput.disabled = true;
	if (modalidadInput.value === "domicilio" && !zonaDomicilioInput.value) {
		mostrarMensaje(disponibilidadMensaje, "Selecciona la zona de traslado para calcular la duración total.");
		return;
	}
	if (!fecha || !duracionTotal) {
		mostrarMensaje(disponibilidadMensaje, fecha ? "Selecciona al menos un servicio para cada persona." : "");
		return;
	}
	if (fecha < fechaLocal()) {
		mostrarMensaje(disponibilidadMensaje, "Selecciona una fecha de hoy en adelante.");
		return;
	}

	mostrarMensaje(disponibilidadMensaje, "Consultando horarios…");
	const horarioPorDefecto = {
		diasLaborables: [0, 1, 2, 3, 4, 5, 6],
		horaInicio: "08:30",
		horaFin: "18:30",
		bloqueos: []
	};
	let horario = horarioPorDefecto;
	let bloqueosConfigurados = [];

	try {
		const configuracionSnapshot = await getDocs(configRef);
		if (!configuracionSnapshot.empty) {
			const documentos = configuracionSnapshot.docs;
			const documentoHorario = documentos.find((documento) =>
				documento.id === "horario" || documento.data().tipo === "horario"
			);
			if (documentoHorario) {
				const datosHorario = documentoHorario.data();
				horario = {
					diasLaborables: Array.isArray(datosHorario.diasLaborables)
						? datosHorario.diasLaborables
						: horarioPorDefecto.diasLaborables,
					horaInicio: datosHorario.horaInicio || datosHorario.horaApertura || horarioPorDefecto.horaInicio,
					horaFin: datosHorario.horaFin || datosHorario.horaCierre || horarioPorDefecto.horaFin,
					bloqueos: Array.isArray(datosHorario.bloqueos) ? datosHorario.bloqueos : []
				};
			}
			bloqueosConfigurados = documentos
				.map((documento) => documento.data())
				.filter((bloqueo) => bloqueo.tipo === "bloqueo" && bloqueo.fecha === fecha);
		}
	} catch (error) {
		console.error("Detalle error agenda:", error);
		horario = horarioPorDefecto;
		bloqueosConfigurados = [];
	}

	try {
		const citasSnapshot = await getDocs(query(citasRef, where("fecha", "==", fecha)));
		if (solicitud !== cargaDisponibilidad) return;

		const diaSemana = new Date(`${fecha}T12:00:00`).getDay();
		if (!horario.diasLaborables.includes(diaSemana)) {
			mostrarMensaje(disponibilidadMensaje, "El estudio no abre ese día. Selecciona otra fecha.");
			return;
		}

		const apertura = minutosDeHora(horario.horaInicio);
		const cierre = minutosDeHora(horario.horaFin);
		if (!Number.isFinite(apertura) || !Number.isFinite(cierre) || apertura >= cierre) {
			throw new Error("El horario configurado tiene horas de apertura o cierre inválidas.");
		}

		const citasActivas = citasSnapshot.docs
			.map((documento) => documento.data())
			.filter((cita) => cita.estado !== "cancelada" &&
				typeof cita.hora === "string" && Number.isFinite(Number(cita.duracionMin)) && Number(cita.duracionMin) > 0)
			.map((cita) => ({
				inicio: minutosDeHora(cita.hora),
				fin: minutosDeHora(cita.hora) + Number(cita.duracionMin)
			}));
		const bloqueosHorario = horario.bloqueos.filter((bloqueo) =>
			!bloqueo.fecha || bloqueo.fecha === fecha
		);
		const bloqueos = [...bloqueosHorario, ...bloqueosConfigurados]
			.map((bloqueo) => ({
				inicio: bloqueo.diaCompleto ? 0 : minutosDeHora(bloqueo.horaInicio),
				fin: bloqueo.diaCompleto ? 1440 : minutosDeHora(bloqueo.horaFin)
			}))
			.filter((bloqueo) => Number.isFinite(bloqueo.inicio) && Number.isFinite(bloqueo.fin) && bloqueo.fin > bloqueo.inicio);
		const ocupados = [...citasActivas, ...bloqueos];
		const opciones = [];
		const ahora = new Date();
		const ahoraMinutos = ahora.getHours() * 60 + ahora.getMinutes();
		for (let inicio = apertura; inicio + duracionTotal <= cierre; inicio += 30) {
			if (fecha === fechaLocal() && inicio <= ahoraMinutos) continue;
			if (!hayCruce(inicio, inicio + duracionTotal, ocupados)) opciones.push(inicio);
		}
		if (!opciones.length) {
			mostrarMensaje(disponibilidadMensaje, "No hay horarios que puedan cubrir el tiempo total de esta reserva. Prueba otra fecha.");
			return;
		}
		horaInput.replaceChildren(new Option("Selecciona una hora", ""));
		for (const inicio of opciones) {
			const hora = horaTexto(inicio);
			horaInput.add(new Option(formatearHora12h(hora), hora));
		}
		if (opciones.some((inicio) => horaTexto(inicio) === horaPrevia)) {
			horaInput.value = horaPrevia;
		}
		horaSeleccionada = horaInput.value;
		horaInput.disabled = false;
		mostrarMensaje(disponibilidadMensaje, `${opciones.length} horarios disponibles para ${formatoDuracion(duracionTotal)}.`);
	} catch (error) {
		console.error("Detalle error agenda:", error);
		mostrarMensaje(disponibilidadMensaje, "No se pudo consultar la disponibilidad. Inténtalo de nuevo más tarde.", true);
	}
}

document.getElementById("agregar-referida").addEventListener("click", agregarAcompanante);
modalidadInput.addEventListener("change", actualizarModalidadDomicilio);
zonaDomicilioInput.addEventListener("change", actualizarDuracion);
formulario.addEventListener("change", (evento) => {
	if (evento.target !== horaInput) actualizarDuracion();
});
horaInput.addEventListener("change", () => {
	horaSeleccionada = horaInput.value;
});
titularNombreInput.addEventListener("input", actualizarDuracion);
titularTelefonoInput.addEventListener("input", actualizarDuracion);
titularTelefonoInput.addEventListener("blur", () => {
	const telefono = normalizarTelefonoVE(titularTelefonoInput.value);
	if (telefono) titularTelefonoInput.value = telefono;
});
fechaInput.min = fechaLocal();
fechaInput.addEventListener("change", actualizarDisponibilidad);

if (seleccionCatalogo?.trim()) {
	const catalogoNormalizado = seleccionCatalogo
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLocaleLowerCase("es");
	const palabrasClaveServicios = {
		Manicure: ["manicur"],
		"Nivelación": ["nivelacion"],
		Softgel: ["softgel"],
		Jellytips: ["jelly"],
		Dual: ["dual"],
		Esculpido: ["esculp", "acril"],
		Pedicure: ["pedicur"],
		Quiropedia: ["quiroped"],
		"Uñas adicional": ["adicional"],
		Retiro: ["retiro"],
		Laser: ["laser"]
	};
	const servicioCoincidente = [...formulario.querySelectorAll("input[name='serviciosTitular']")]
		.find((checkbox) => palabrasClaveServicios[checkbox.value]?.some((palabra) => catalogoNormalizado.includes(palabra)));
	if (servicioCoincidente) {
		servicioCoincidente.checked = true;
		servicioCoincidente.dispatchEvent(new Event("change", { bubbles: true }));
	}
	if (materialCatalogo && materialTecnicaSelect && MATERIALES_OFICIALES.includes(materialCatalogo)) {
		materialTecnicaSelect.value = materialCatalogo;
	}

	const notasInput = formulario.querySelector("#notas, textarea[name*='nota']");
	if (notasInput && !notasInput.value.trim()) {
		notasInput.value = `Estilo de referencia: ${seleccionCatalogo.trim()}`;
	}
}

formulario.addEventListener("submit", async (evento) => {
	evento.preventDefault();
	if (enviandoCita) return;
	enviandoCita = true;
	submitButton.disabled = true;
	if (!formulario.reportValidity()) {
		liberarBloqueoReserva();
		return;
	}
	const personas = personasDeReserva();
	if (personas.some((persona) => !persona.nombre || !persona.servicios.length)) {
		mostrarMensaje(agendaMensaje, "Completa el nombre y al menos un servicio para cada persona.", true);
		liberarBloqueoReserva();
		return;
	}
	if (!personas[0].telefono ||
		personas.some((persona, indice) => {
			const telefonoCrudo = indice === 0
				? titularTelefonoInput.value
				: referidasLista.querySelectorAll(".agenda-acompanante [name='telefono']")[indice - 1].value;
			return telefonoCrudo.trim() && !persona.telefono;
		})) {
		mostrarMensaje(agendaMensaje, "Ingresa un teléfono venezolano válido: 10 dígitos, 0 + 10 dígitos o +58 + 10 dígitos.", true);
		liberarBloqueoReserva();
		return;
	}
	titularTelefonoInput.value = personas[0].telefono;
	for (const [indice, elemento] of [...referidasLista.querySelectorAll(".agenda-acompanante")].entries()) {
		const telefonoInput = elemento.querySelector("[name='telefono']");
		if (personas[indice + 1].telefono) telefonoInput.value = personas[indice + 1].telefono;
	}
	const telefonosAcompanantes = personas.slice(1).map((persona) => persona.telefono).filter(Boolean);
	if (telefonosAcompanantes.includes(personas[0].telefono) ||
		new Set(telefonosAcompanantes).size !== telefonosAcompanantes.length) {
		mostrarMensaje(agendaMensaje, "Cada persona debe registrar un teléfono distinto; no repitas el teléfono de la titular.", true);
		liberarBloqueoReserva();
		return;
	}
	const modalidad = modalidadInput.value;
	const zonaDomicilio = modalidad === "domicilio" ? zonaDomicilioInput.value : "";
	const direccionDomicilio = modalidad === "domicilio" ? direccionDomicilioInput.value.trim() : "";
	if (modalidad === "domicilio" && (!zonaDomicilio || !minutosTraslado || direccionDomicilio.length < 5)) {
		mostrarMensaje(agendaMensaje, "Selecciona la zona de traslado e ingresa la dirección exacta con una referencia.", true);
		liberarBloqueoReserva();
		return;
	}
	if (!fechaInput.value || !horaInput.value || !duracionTotal) {
		mostrarMensaje(agendaMensaje, "Selecciona los servicios, una fecha y un horario disponible.", true);
		liberarBloqueoReserva();
		return;
	}
	if (fechaInput.value < fechaLocal()) {
		mostrarMensaje(agendaMensaje, "La fecha de la cita no puede estar en el pasado.", true);
		liberarBloqueoReserva();
		return;
	}

	mostrarMensaje(agendaMensaje, "Confirmando disponibilidad y enviando tu solicitud…");
	enlacesCalendario.hidden = true;
	resumenConfirmacion.hidden = true;
	confirmacionWhatsapp.hidden = true;
	try {
		const fecha = fechaInput.value;
		const hora = horaInput.value;
		const nombre = titularNombreInput.value.trim();
		const telefono = personas[0].telefono;
		const email = formulario.elements.email.value.trim();
		const notasBase = formulario.elements.notas.value.trim();
		const materialElegido = materialTecnicaWrap && !materialTecnicaWrap.hidden && materialTecnicaSelect?.value
			? materialTecnicaSelect.value
			: "";
		const notas = materialElegido
			? [notasBase, `Material para técnica: ${materialElegido}`].filter(Boolean).join("\n")
			: notasBase;
		const inicioMinutos = minutosDeHora(hora);
		const finMinutos = inicioMinutos + duracionTotal;
		const servicios = personas.flatMap((persona) => persona.servicios);
		const resumenServicios = servicios.join(", ");
		const acompanantes = personas.slice(1)
			.map((persona) => `${persona.nombre} (${persona.servicios.join(", ")})`)
			.join("; ");
		const idsOcupacion = [];
		for (let minuto = inicioMinutos; minuto < finMinutos; minuto += 30) {
			idsOcupacion.push(`${fecha}_${horaTexto(minuto).replace(":", "")}`);
		}
		let enlaces = { google_calendar_url: "", ics_data_url: "" };
		try {
			enlaces = crearEnlacesCalendario({
				fecha,
				hora,
				duracion: duracionTotal,
				nombre,
				telefono,
				servicios: resumenServicios,
				acompanantes,
				notas,
				modalidad,
				zonaDomicilio,
				direccionDomicilio
			});
		} catch (error) {
			console.error("No se pudieron generar los enlaces de calendario para la cita.", error);
		}
		const citaRef = doc(citasRef);
		const parametrosCorreo = {
			to_email: ADMIN_EMAIL,
			cita_id: citaRef.id,
			cliente_nombre: nombre,
			name: nombre,
			cliente_telefono: normalizarTelefonoVE(telefono) || telefono,
			cliente_email: email || "No indicado",
			fecha,
			hora: formatearHora12h(`${hora} - ${horaTexto(finMinutos)}`),
			servicios: resumenServicios,
			duracion: formatoDuracion(duracionTotal),
			acompanantes: acompanantes || "Ninguna",
			modalidad: modalidad === "domicilio" ? `Servicio a domicilio · ${zonaDomicilio}` : "En el estudio (MayNails Studio)",
			direccion_domicilio: direccionDomicilio || "No aplica",
			minutos_traslado: minutosTraslado,
			politica_cancelacion: "Toda cancelación o reprogramación debe realizarse con al menos 24 horas de anticipación para poder liberar ese espacio para otra persona.",
			notas: notas || "Sin notas",
			google_calendar_url: enlaces.google_calendar_url || "",
			ics_data_url: enlaces.ics_data_url || ""
		};
		const datosRef = doc(db, "citas_datos", citaRef.id);
		await runTransaction(db, async (transaccion) => {
			const ocupaciones = await Promise.all(idsOcupacion.map((id) =>
				transaccion.get(doc(ocupacionRef, id))
			));
			if (ocupaciones.some((ocupacion) => ocupacion.exists())) {
				throw new Error("Ese horario acaba de ser reservado. Selecciona otro horario.");
			}
			transaccion.set(citaRef, {
				fecha,
				hora,
				horaFin: horaTexto(finMinutos),
				duracionMin: duracionTotal,
				estado: "solicitada",
				servicios,
				participantes: personas.length,
				ocupacionIds: idsOcupacion,
				modalidad,
				zonaDomicilio,
				minutosTraslado,
				creadaEn: serverTimestamp()
			});
			transaccion.set(datosRef, {
				citaId: citaRef.id,
				clienteTelefono: telefono,
				telefonoNormalizado: telefono,
				titular: {
					...personas[0],
					telefonoNormalizado: telefono,
					...(email ? { email } : {})
				},
				referidas: personas.slice(1),
				modalidad,
				zonaDomicilio,
				minutosTraslado,
				direccionDomicilio
			});
			for (let indice = 0; indice < idsOcupacion.length; indice += 1) {
				const minuto = inicioMinutos + indice * 30;
				transaccion.set(doc(ocupacionRef, idsOcupacion[indice]), {
					citaId: citaRef.id,
					fecha,
					hora: horaTexto(minuto),
					horaFin: horaTexto(minuto + 30)
				});
			}
		});
		if (!correosCitasEnviados.has(citaRef.id)) {
			registrarCorreoCitaEnviado(citaRef.id);
			await enviarCorreoDirecto(parametrosCorreo, "la administradora (mayracmarin25@gmail.com)");
		} else {
			console.warn(`[EmailJS] Se omitió el correo duplicado de la cita ${citaRef.id}.`);
		}
		if (enlaces.google_calendar_url || enlaces.ics_data_url) {
			mostrarEnlacesCalendario(enlaces);
		}
		const mensajeWhatsApp = [
			`Hola, solicito confirmar mi cita en MayNails Studio.`,
			`Nombre: ${nombre}.`,
			`Teléfono: ${telefono}.`,
			`Servicios: ${resumenServicios}.`,
			`Fecha: ${fecha}.`,
			`Hora: ${formatearHora12h(`${hora} - ${horaTexto(finMinutos)}`)}.`,
			`Modalidad: ${modalidad === "domicilio" ? `Servicio a domicilio · ${zonaDomicilio}` : "En el estudio (MayNails Studio)"}.`,
			direccionDomicilio ? `Dirección: ${direccionDomicilio}.` : "",
			`Notas: ${notas || "Sin notas adicionales"}.`,
			"Toda cancelación o reprogramación debe realizarse con al menos 24 horas de anticipación para poder liberar ese espacio para otra persona."
		].filter(Boolean).join("\n");
		linkConfirmacionWhatsapp.href = `https://wa.me/584242079359?text=${encodeURIComponent(mensajeWhatsApp)}`;
		confirmacionWhatsapp.hidden = false;
		resumenConfirmacion.textContent = `Solicitud enviada para ${fecha}, de ${formatearHora12h(`${hora} - ${horaTexto(finMinutos)}`)}. ${modalidad === "domicilio" ? `Servicio a domicilio en zona ${zonaDomicilio}, dirección: ${direccionDomicilio}. Se reservaron ${formatoDuracion(duracionTotal)}, incluidos ${formatoDuracion(minutosTraslado)} de traslado ida y vuelta.` : "Modalidad: en el estudio."} Recuerda que toda cancelación o reprogramación requiere al menos 24 horas de anticipación para liberar el espacio.`;
		resumenConfirmacion.hidden = false;

		formulario.reset();
		referidasLista.replaceChildren();
		actualizarModalidadDomicilio();
		fechaInput.min = fechaLocal();
		horaInput.replaceChildren(new Option("Selecciona primero la fecha y los servicios", ""));
		horaSeleccionada = "";
		horaInput.disabled = true;
		actualizarDuracion();
		mostrarMensaje(agendaMensaje, "¡Solicitud enviada! MayNails Studio confirmará tu cita pronto.");
		mostrarMensaje(disponibilidadMensaje, "");
	} catch (error) {
		console.error("No se pudo guardar la solicitud de cita.", error);
		mostrarMensaje(
			agendaMensaje,
			error.message === "Ese horario acaba de ser reservado. Selecciona otro horario."
				? error.message
				: "No se pudo guardar la reserva. Inténtalo de nuevo o contáctanos por WhatsApp.",
			true
		);
		await actualizarDisponibilidad();
	} finally {
		liberarBloqueoReserva();
	}
});
