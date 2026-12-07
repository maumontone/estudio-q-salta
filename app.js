/* ============================================================================
   MOTOR INTERACTIVO DE LA ENCUESTA Q (NO NECESITAS EDITAR ESTE ARCHIVO)
   Para editar textos, frases o la URL de Google Sheets, edita: config.js
   Para editar colores, tipografías o tamaños, edita: styles.css
   ============================================================================ */

const STORAGE_KEY = "qsort_salta_v1_state";

let state = {
  pasoActual: 0,
  inicioTimestamp: null,
  participante: {
    idInterna: "",
    filiacionCat: "",
    filiacionDetalle: "",
    consentimiento: false
  },
  ordenPresentacion: [], // Orden aleatorio de IDs (1..35) para Paso 1
  p1Indice: 0,
  pilas: {},             // stmtId -> "neg" | "neu" | "pos"
  grilla: {},            // score ("-4".."+4") -> array de stmtIds
  justificaciones: {},   // stmtId -> string
  comentarioFinal: "",
  enviado: false
};

let tarjetaActiva = null;   // stmtId seleccionada actualmente en Paso 2
let filtroBandeja = "all";  // "all" | "pos" | "neg" | "neu"
let ultimoPayload = null;

/* ---------------- INICIALIZACIÓN ---------------- */
function initApp() {
  aplicarTextosDesdeConfig();
  cargarEstado();
  if (!state.ordenPresentacion || state.ordenPresentacion.length !== Q_SET.length) {
    inicializarOrdenPresentacion();
  }
  asegurarEstructuraGrilla();
  poblarFormularioPortada();
  irAPaso(state.pasoActual, false);
}

function aplicarTextosDesdeConfig() {
  document.title = "Estudio Q — " + CONFIG_ESTUDIO.titulo;
  document.getElementById("uiInstitucion").textContent = CONFIG_ESTUDIO.institucion;
  document.getElementById("uiTitulo").textContent = CONFIG_ESTUDIO.titulo;
  document.getElementById("uiPortadaTitulo").textContent = CONFIG_ESTUDIO.subtitulo;
  document.getElementById("uiPortadaIntro").textContent = CONFIG_ESTUDIO.introduccion;
  document.getElementById("uiPortadaResumenPasos").innerHTML = CONFIG_ESTUDIO.resumenPasosHtml;
  document.getElementById("uiTextoConsentimiento").textContent = CONFIG_ESTUDIO.textoConsentimiento;
  document.getElementById("uiConsignaPaso1").textContent = CONFIG_ESTUDIO.consignaPaso1;
  document.getElementById("uiConsignaPaso2").textContent = CONFIG_ESTUDIO.consignaPaso2;
  document.getElementById("uiConsignaPaso3").textContent = CONFIG_ESTUDIO.consignaPaso3;

  const sel = document.getElementById("selectFiliacion");
  sel.innerHTML = `<option value="">-- Seleccione una opción --</option>` +
    CONFIG_ESTUDIO.opcionesFiliacion.map(op => `<option value="${escapeHtml(op)}">${escapeHtml(op)}</option>`).join("");
}

function inicializarOrdenPresentacion() {
  const ids = Q_SET.map(s => s.id);
  if (CONFIG_ESTUDIO.mezclarOrdenPorParticipante) {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
  }
  state.ordenPresentacion = ids;
}

function asegurarEstructuraGrilla() {
  CONFIG_GRILLA.forEach(col => {
    if (!Array.isArray(state.grilla[col.score])) {
      state.grilla[col.score] = [];
    }
  });
}

function getStmt(id) {
  return Q_SET.find(s => s.id === Number(id));
}

function guardarEstado() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {}
}

function cargarEstado() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state = Object.assign(state, parsed);
    }
  } catch (e) {}
}

function poblarFormularioPortada() {
  document.getElementById("inputIdInterna").value = state.participante.idInterna || "";
  document.getElementById("selectFiliacion").value = state.participante.filiacionCat || "";
  document.getElementById("inputFiliacionDetalle").value = state.participante.filiacionDetalle || "";
  document.getElementById("checkConsentimiento").checked = !!state.participante.consentimiento;
  document.getElementById("inputComentarioFinal").value = state.comentarioFinal || "";
}

/* ---------------- NAVEGACIÓN ENTRE PASOS ---------------- */
function irAPaso(numPaso, scrollArriba = true) {
  state.pasoActual = numPaso;
  guardarEstado();

  for (let i = 0; i <= 4; i++) {
    const sec = document.getElementById("step-" + i);
    if (sec) sec.classList.toggle("active", i === numPaso);
  }

  const labels = ["Inicio", "Paso 1 / 3", "Paso 2 / 3", "Paso 3 / 3", "Finalizado"];
  document.getElementById("uiStepBadge").textContent = labels[numPaso] || "";

  for (let i = 0; i < 4; i++) {
    const dot = document.getElementById("dot-" + i);
    if (!dot) continue;
    dot.className = "step-dot" + (i < numPaso ? " done" : (i === numPaso ? " active" : ""));
  }

  if (numPaso === 1) renderPaso1();
  if (numPaso === 2) renderPaso2();
  if (numPaso === 3) renderPaso3();

  if (scrollArriba) window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------------- PASO 0: PORTADA ---------------- */
function iniciarPaso1() {
  const idInterna = document.getElementById("inputIdInterna").value.trim();
  const filiacionCat = document.getElementById("selectFiliacion").value.trim();
  const filiacionDetalle = document.getElementById("inputFiliacionDetalle").value.trim();
  const consentimiento = document.getElementById("checkConsentimiento").checked;

  if (!idInterna) {
    mostrarToast("Por favor, ingrese una ID interna o seudónimo.", "error");
    return;
  }
  if (!filiacionCat) {
    mostrarToast("Por favor, seleccione su filiación institucional o rol.", "error");
    return;
  }
  if (!consentimiento) {
    mostrarToast("Debe aceptar el consentimiento informado para continuar.", "error");
    return;
  }

  state.participante = { idInterna, filiacionCat, filiacionDetalle, consentimiento };
  if (!state.inicioTimestamp) state.inicioTimestamp = new Date().toISOString();
  guardarEstado();
  irAPaso(1);
}

/* ---------------- PASO 1: CLASIFICACIÓN PRELIMINAR ---------------- */
function renderPaso1() {
  const total = state.ordenPresentacion.length;
  const clasificadas = Object.keys(state.pilas).length;

  let cntNeg = 0, cntNeu = 0, cntPos = 0;
  Object.values(state.pilas).forEach(v => {
    if (v === "neg") cntNeg++;
    if (v === "neu") cntNeu++;
    if (v === "pos") cntPos++;
  });
  document.getElementById("cntP1Neg").textContent = cntNeg;
  document.getElementById("cntP1Neu").textContent = cntNeu;
  document.getElementById("cntP1Pos").textContent = cntPos;

  if (state.p1Indice >= total && clasificadas === total) {
    document.getElementById("paso1Tarjetas").style.display = "none";
    document.getElementById("paso1Resumen").style.display = "block";
    renderPaso1Resumen();
    return;
  }

  if (state.p1Indice >= total) state.p1Indice = total - 1;
  document.getElementById("paso1Tarjetas").style.display = "block";
  document.getElementById("paso1Resumen").style.display = "none";

  const stmtId = state.ordenPresentacion[state.p1Indice];
  const stmt = getStmt(stmtId);

  document.getElementById("p1ProgresoTexto").textContent = `Frase ${state.p1Indice + 1} de ${total} (Código Q${String(stmt.id).padStart(2, "0")})`;
  document.getElementById("p1Barra").style.width = `${Math.round(((state.p1Indice) / total) * 100)}%`;
  document.getElementById("p1CardNum").textContent = `Afirmación #${stmt.id}`;
  document.getElementById("p1CardText").textContent = stmt.texto;
  document.getElementById("btnP1Anterior").disabled = (state.p1Indice === 0);
}

function clasificarActual(pila) {
  const stmtId = state.ordenPresentacion[state.p1Indice];
  state.pilas[stmtId] = pila;
  state.p1Indice++;
  guardarEstado();
  renderPaso1();
}

function retrocederPaso1() {
  if (state.p1Indice > 0) {
    state.p1Indice--;
    guardarEstado();
    renderPaso1();
  }
}

function volverATarjetaPaso1() {
  state.p1Indice = state.ordenPresentacion.length - 1;
  guardarEstado();
  renderPaso1();
}

function moverPilaPaso1(stmtId, nuevaPila) {
  state.pilas[stmtId] = nuevaPila;
  guardarEstado();
  renderPaso1Resumen();
}

function renderPaso1Resumen() {
  const cont = document.getElementById("p1ReviewGrid");
  const grupos = [
    { key: "neg", titulo: "En desacuerdo", color: "var(--color-desacuerdo)" },
    { key: "neu", titulo: "Neutral / Indiferente", color: "var(--color-neutral)" },
    { key: "pos", titulo: "De acuerdo", color: "var(--color-acuerdo)" }
  ];

  cont.innerHTML = grupos.map(g => {
    const items = state.ordenPresentacion
      .filter(id => state.pilas[id] === g.key)
      .map(id => getStmt(id));

    const itemsHtml = items.length === 0
      ? `<p class="muted" style="font-size:0.78rem;">Sin frases en este grupo.</p>`
      : items.map(s => `
          <div class="mini-review-item">
            <div><strong>#${s.id}.</strong> ${escapeHtml(s.texto)}</div>
            <div class="mini-move-btns">
              ${g.key !== "neg" ? `<button class="mini-move-btn" onclick="moverPilaPaso1(${s.id}, 'neg')">&larr; Desacuerdo</button>` : ""}
              ${g.key !== "neu" ? `<button class="mini-move-btn" onclick="moverPilaPaso1(${s.id}, 'neu')">Neutral</button>` : ""}
              ${g.key !== "pos" ? `<button class="mini-move-btn" onclick="moverPilaPaso1(${s.id}, 'pos')">Acuerdo &rarr;</button>` : ""}
            </div>
          </div>
        `).join("");

    return `
      <div class="pile-col-review">
        <h4 style="color:${g.color};">${g.titulo} (${items.length})</h4>
        ${itemsHtml}
      </div>
    `;
  }).join("");
}

/* ---------------- PASO 2: GRILLA Q FORZADA ---------------- */
function getUbicacionEnGrilla(stmtId) {
  const numId = Number(stmtId);
  for (const col of CONFIG_GRILLA) {
    if ((state.grilla[col.score] || []).includes(numId)) return col.score;
  }
  return null;
}

function totalUbicadasEnGrilla() {
  return CONFIG_GRILLA.reduce((acc, col) => acc + (state.grilla[col.score] ? state.grilla[col.score].length : 0), 0);
}

function renderPaso2() {
  const totalUbicadas = totalUbicadasEnGrilla();
  const totalFrases = Q_SET.length;
  const pendientes = totalFrases - totalUbicadas;

  document.getElementById("p2ContadorUbicadas").textContent = `Ubicadas: ${totalUbicadas} / ${totalFrases}`;
  document.getElementById("p2PendientesCount").textContent = pendientes;

  const btnPaso3 = document.getElementById("btnIrPaso3");
  btnPaso3.disabled = (totalUbicadas !== totalFrases);
  btnPaso3.textContent = totalUbicadas === totalFrases
    ? "Continuar a la entrevista breve →"
    : `Continuar a la entrevista breve (${totalUbicadas}/${totalFrases}) →`;

  renderBarraTarjetaActiva();
  renderGrillaBoard();
  renderBandejaPendientes();
}

function seleccionarTarjeta(stmtId) {
  const numId = Number(stmtId);
  tarjetaActiva = (tarjetaActiva === numId) ? null : numId;
  renderPaso2();
}

function deseleccionarTarjeta() {
  tarjetaActiva = null;
  renderPaso2();
}

function ubicarEnColumna(stmtId, targetScore) {
  const numId = Number(stmtId);
  const colDef = CONFIG_GRILLA.find(c => c.score === targetScore);
  if (!colDef) return;

  const actualScore = getUbicacionEnGrilla(numId);
  if (actualScore === targetScore) {
    tarjetaActiva = null;
    renderPaso2();
    return;
  }

  if (state.grilla[targetScore].length >= colDef.cupo) {
    mostrarToast(`La columna ${targetScore} ya está completa (${colDef.cupo}/${colDef.cupo}). Quita una tarjeta primero o elige otra columna.`, "error");
    return;
  }

  // Quitar de su columna anterior si estaba ubicada
  if (actualScore) {
    state.grilla[actualScore] = state.grilla[actualScore].filter(id => id !== numId);
  }

  state.grilla[targetScore].push(numId);
  tarjetaActiva = null;
  guardarEstado();
  renderPaso2();
}

function devolverActivaABandeja() {
  if (tarjetaActiva === null) return;
  const actualScore = getUbicacionEnGrilla(tarjetaActiva);
  if (actualScore) {
    state.grilla[actualScore] = state.grilla[actualScore].filter(id => id !== tarjetaActiva);
  }
  tarjetaActiva = null;
  guardarEstado();
  renderPaso2();
}

function vaciarGrilla() {
  if (totalUbicadasEnGrilla() === 0) return;
  if (!confirm("¿Seguro que desea vaciar todas las frases ubicadas en la grilla?")) return;
  CONFIG_GRILLA.forEach(col => { state.grilla[col.score] = []; });
  tarjetaActiva = null;
  guardarEstado();
  renderPaso2();
}

function renderBarraTarjetaActiva() {
  const bar = document.getElementById("activeHandBar");
  if (tarjetaActiva === null) {
    bar.classList.remove("visible");
    return;
  }

  const stmt = getStmt(tarjetaActiva);
  const actualScore = getUbicacionEnGrilla(tarjetaActiva);
  bar.classList.add("visible");
  document.getElementById("activeHandTitle").textContent =
    actualScore ? `Frase #${stmt.id} (ubicada en ${actualScore})` : `Frase #${stmt.id} seleccionada`;
  document.getElementById("activeHandText").textContent = stmt.texto;
  document.getElementById("btnDevolverBandeja").style.display = actualScore ? "inline-flex" : "none";

  const picker = document.getElementById("quickColPicker");
  picker.innerHTML = CONFIG_GRILLA.map(col => {
    const usados = state.grilla[col.score].length;
    const lleno = usados >= col.cupo && actualScore !== col.score;
    return `
      <button class="qcp-btn ${col.clase} ${lleno ? 'full' : ''}" ${lleno ? 'disabled' : ''} onclick="ubicarEnColumna(${stmt.id}, '${col.score}')">
        <span>${col.score}</span>
        <small>${usados}/${col.cupo}</small>
      </button>
    `;
  }).join("");
}

function renderGrillaBoard() {
  const board = document.getElementById("qGridBoard");
  board.innerHTML = CONFIG_GRILLA.map(col => {
    const ids = state.grilla[col.score] || [];
    const completo = ids.length === col.cupo;

    let slotsHtml = "";
    for (let i = 0; i < col.cupo; i++) {
      const id = ids[i];
      if (id !== undefined) {
        const stmt = getStmt(id);
        const pila = state.pilas[id] || "neu";
        const isSel = tarjetaActiva === id;
        slotsHtml += `
          <div class="q-slot filled pile-${pila} ${isSel ? 'is-selected' : ''}"
               draggable="true"
               ondragstart="onDragStart(event, ${id})"
               onclick="seleccionarTarjeta(${id})"
               title="#${id}: ${escapeHtml(stmt.texto)}">
            <div class="slot-num">#${id}</div>
            <div class="slot-snippet">${escapeHtml(stmt.texto)}</div>
          </div>
        `;
      } else {
        slotsHtml += `
          <div class="q-slot" onclick="onEmptySlotClick('${col.score}')">
            <span>${tarjetaActiva !== null ? '+ Ubicar' : 'Vacío'}</span>
          </div>
        `;
      }
    }

    return `
      <div class="q-col"
           ondragover="onDragOver(event)"
           ondragleave="onDragLeave(event)"
           ondrop="onDropCol(event, '${col.score}')">
        <div class="q-col-head ${col.clase}">${col.score}</div>
        <div class="q-col-quota ${completo ? 'complete' : ''}">${ids.length} / ${col.cupo}</div>
        ${slotsHtml}
      </div>
    `;
  }).join("");
}

function onEmptySlotClick(score) {
  if (tarjetaActiva !== null) {
    ubicarEnColumna(tarjetaActiva, score);
  }
}

/* Drag & Drop nativo para PC */
function onDragStart(ev, stmtId) {
  ev.dataTransfer.setData("text/plain", String(stmtId));
  tarjetaActiva = Number(stmtId);
}

function onDragOver(ev) {
  ev.preventDefault();
  ev.currentTarget.classList.add("drag-over");
}

function onDragLeave(ev) {
  ev.currentTarget.classList.remove("drag-over");
}

function onDropCol(ev, targetScore) {
  ev.preventDefault();
  ev.currentTarget.classList.remove("drag-over");
  const stmtId = Number(ev.dataTransfer.getData("text/plain"));
  if (!isNaN(stmtId)) {
    ubicarEnColumna(stmtId, targetScore);
  }
}

function setTrayFilter(f) {
  filtroBandeja = f;
  ["all", "pos", "neg", "neu"].forEach(k => {
    document.getElementById("trayTab-" + k).classList.toggle("active", k === f);
  });
  renderBandejaPendientes();
}

function renderBandejaPendientes() {
  const cont = document.getElementById("trayCardsContainer");
  const ubicadasSet = new Set();
  CONFIG_GRILLA.forEach(c => (state.grilla[c.score] || []).forEach(id => ubicadasSet.add(id)));

  // Ordenar pendientes sugerido: primero "pos" (+4/+3), luego "neg" (-4/-3), luego "neu" (0)
  const pesoPila = { pos: 1, neg: 2, neu: 3 };
  const pendientesAll = state.ordenPresentacion
    .filter(id => !ubicadasSet.has(id))
    .sort((a, b) => (pesoPila[state.pilas[a] || "neu"] - pesoPila[state.pilas[b] || "neu"]));

  const cPos = pendientesAll.filter(id => state.pilas[id] === "pos").length;
  const cNeg = pendientesAll.filter(id => state.pilas[id] === "neg").length;
  const cNeu = pendientesAll.filter(id => (state.pilas[id] || "neu") === "neu").length;

  document.getElementById("trayTab-all").textContent = `Todas (${pendientesAll.length})`;
  document.getElementById("trayTab-pos").textContent = `✔ De acuerdo (${cPos})`;
  document.getElementById("trayTab-neg").textContent = `✖ En desacuerdo (${cNeg})`;
  document.getElementById("trayTab-neu").textContent = `— Neutrales (${cNeu})`;

  const filtradas = pendientesAll.filter(id => {
    if (filtroBandeja === "all") return true;
    return (state.pilas[id] || "neu") === filtroBandeja;
  });

  if (pendientesAll.length === 0) {
    cont.innerHTML = `<div class="info-banner" style="grid-column:1/-1; margin:0;"><strong>¡Excelente!</strong> Ya ubicaste las 35 frases en la grilla. Puedes ajustar cualquier posición o hacer clic en <em>"Continuar a la entrevista breve"</em>.</div>`;
    return;
  }

  if (filtradas.length === 0) {
    cont.innerHTML = `<p class="muted" style="grid-column:1/-1;">No quedan frases pendientes en este grupo. Selecciona otra pestaña arriba.</p>`;
    return;
  }

  const labelPila = { pos: "De acuerdo", neg: "En desacuerdo", neu: "Neutral" };
  cont.innerHTML = filtradas.map(id => {
    const stmt = getStmt(id);
    const pila = state.pilas[id] || "neu";
    const isSel = tarjetaActiva === id;
    return `
      <div class="tray-card pile-${pila} ${isSel ? 'is-selected' : ''}"
           draggable="true"
           ondragstart="onDragStart(event, ${id})"
           onclick="seleccionarTarjeta(${id})">
        <div class="tray-card-head">
          <span style="color:var(--color-primario);">Frase #${id}</span>
          <span class="muted" style="font-size:0.72rem;">${labelPila[pila]}</span>
        </div>
        <div class="tray-card-text">${escapeHtml(stmt.texto)}</div>
      </div>
    `;
  }).join("");
}

/* ---------------- PASO 3: ENTREVISTA POST-SORT ---------------- */
function renderPaso3() {
  const idsMas4 = state.grilla["+4"] || [];
  const idsMenos4 = state.grilla["-4"] || [];

  document.getElementById("extremosMas4").innerHTML = idsMas4.map(id => renderBloqueExtremo(id, "+4", "pos")).join("");
  document.getElementById("extremosMenos4").innerHTML = idsMenos4.map(id => renderBloqueExtremo(id, "-4", "neg")).join("");
  document.getElementById("inputComentarioFinal").value = state.comentarioFinal || "";
}

function renderBloqueExtremo(stmtId, puntaje, cls) {
  const stmt = getStmt(stmtId);
  const val = state.justificaciones[stmtId] || "";
  return `
    <div class="extreme-item ${cls}">
      <div style="font-size:0.78rem; font-weight:800; color:var(--color-texto-secundario);">Frase #${stmt.id} &middot; Puntaje ${puntaje}</div>
      <div class="extreme-quote">“${escapeHtml(stmt.texto)}”</div>
      <textarea class="form-textarea"
                placeholder="¿Por qué ubicó esta afirmación en ${puntaje}? (Breve explicación)"
                oninput="guardarJustificacion(${stmt.id}, this.value)">${escapeHtml(val)}</textarea>
    </div>
  `;
}

function guardarJustificacion(stmtId, texto) {
  state.justificaciones[stmtId] = texto;
  guardarEstado();
}

/* ---------------- PASO 4: ENVÍO Y EXPORTACIÓN ---------------- */
function construirPayloadFinal() {
  state.comentarioFinal = document.getElementById("inputComentarioFinal").value.trim();
  guardarEstado();

  const scoresPorId = {};
  CONFIG_GRILLA.forEach(col => {
    (state.grilla[col.score] || []).forEach(id => {
      scoresPorId[id] = Number(col.score);
    });
  });

  const finTs = new Date();
  const inicioTs = state.inicioTimestamp ? new Date(state.inicioTimestamp) : finTs;
  const duracionSeg = Math.max(1, Math.round((finTs - inicioTs) / 1000));

  const idsMas4 = state.grilla["+4"] || [];
  const idsMenos4 = state.grilla["-4"] || [];

  return {
    timestamp_fin: finTs.toISOString(),
    duracion_seg: duracionSeg,
    id_participante: state.participante.idInterna,
    filiacion_cat: state.participante.filiacionCat,
    filiacion_detalle: state.participante.filiacionDetalle || "",
    puntajes_qset: scoresPorId, // {1: -2, 2: +4, ..., 35: 0}
    extremos_mas4: idsMas4.map(id => ({
      id: id,
      texto: getStmt(id).texto,
      justificacion: (state.justificaciones[id] || "").trim()
    })),
    extremos_menos4: idsMenos4.map(id => ({
      id: id,
      texto: getStmt(id).texto,
      justificacion: (state.justificaciones[id] || "").trim()
    })),
    comentario_general: state.comentarioFinal,
    pilas_preliminares: state.pilas
  };
}

async function enviarEncuesta() {
  if (totalUbicadasEnGrilla() !== Q_SET.length) {
    mostrarToast("Debe ubicar las 35 frases en la grilla antes de enviar.", "error");
    return;
  }

  const btn = document.getElementById("btnEnviarEncuesta");
  btn.disabled = true;
  btn.textContent = "Enviando respuestas...";

  ultimoPayload = construirPayloadFinal();
  const url = (CONFIG_ESTUDIO.GOOGLE_SCRIPT_URL || "").trim();

  let mensajeEstado = "";
  if (url) {
    try {
      await fetch(url, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(ultimoPayload)
      });
      mensajeEstado = "Sus respuestas fueron enviadas y registradas correctamente en la base de datos del estudio. Si lo desea, también puede descargar un comprobante local.";
      mostrarToast("¡Respuestas enviadas con éxito!", "ok");
    } catch (err) {
      mensajeEstado = "No se pudo verificar la conexión a internet al enviar. Por favor, toque 'Descargar respaldo CSV' o 'Copiar resumen' y envíelo al equipo de investigación.";
      mostrarToast("Sin conexión: descargue el respaldo CSV", "error");
    }
  } else {
    mensajeEstado = "Modo local/prueba (URL de Google Sheets aún no configurada en config.js). Puede descargar ahora el archivo CSV listo para R / Ken-Q o el JSON completo.";
  }

  state.enviado = true;
  guardarEstado();

  document.getElementById("uiEstadoEnvio").textContent = mensajeEstado;
  document.getElementById("uiResumenFinal").innerHTML = `
    <div><strong>ID / Seudónimo:</strong> ${escapeHtml(ultimoPayload.id_participante)}</div>
    <div><strong>Filiación / Rol:</strong> ${escapeHtml(ultimoPayload.filiacion_cat)}${ultimoPayload.filiacion_detalle ? " — " + escapeHtml(ultimoPayload.filiacion_detalle) : ""}</div>
    <div><strong>Tiempo total:</strong> ${Math.floor(ultimoPayload.duracion_seg / 60)} min ${ultimoPayload.duracion_seg % 60} seg</div>
    <div><strong>Frases en +4:</strong> ${ultimoPayload.extremos_mas4.map(x => "#" + x.id).join(", ")} &nbsp;|&nbsp; <strong>Frases en -4:</strong> ${ultimoPayload.extremos_menos4.map(x => "#" + x.id).join(", ")}</div>
  `;

  btn.disabled = false;
  btn.textContent = "Finalizar y enviar respuestas ✔";
  irAPaso(4);
}

function descargarCSV() {
  const p = ultimoPayload || construirPayloadFinal();
  const headers = ["timestamp", "id_participante", "filiacion_cat", "filiacion_detalle", "duracion_seg"];
  const row = [p.timestamp_fin, p.id_participante, p.filiacion_cat, p.filiacion_detalle, p.duracion_seg];

  for (let i = 1; i <= Q_SET.length; i++) {
    headers.push("Q" + String(i).padStart(2, "0"));
    row.push(p.puntajes_qset[i] !== undefined ? p.puntajes_qset[i] : "");
  }

  headers.push("mas4_ids", "mas4_justif", "menos4_ids", "menos4_justif", "comentario_general");
  row.push(
    p.extremos_mas4.map(x => x.id).join("|"),
    p.extremos_mas4.map(x => `[#${x.id}] ${x.justificacion}`).join(" // "),
    p.extremos_menos4.map(x => x.id).join("|"),
    p.extremos_menos4.map(x => `[#${x.id}] ${x.justificacion}`).join(" // "),
    p.comentario_general
  );

  const csvEscape = v => `"${String(v).replace(/"/g, '""')}"`;
  const csvContent = "\uFEFF" + headers.join(",") + "\n" + row.map(csvEscape).join(",") + "\n";
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `QSort_${p.id_participante.replace(/\s+/g, "_")}.csv`;
  a.click();
}

function descargarJSON() {
  const p = ultimoPayload || construirPayloadFinal();
  const blob = new Blob([JSON.stringify(p, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `QSort_${p.id_participante.replace(/\s+/g, "_")}.json`;
  a.click();
}

function copiarResumen() {
  const p = ultimoPayload || construirPayloadFinal();
  const vector = [];
  for (let i = 1; i <= Q_SET.length; i++) vector.push(`Q${String(i).padStart(2,"0")}:${p.puntajes_qset[i]}`);
  const txt = [
    `Q-Sort Salta | ID: ${p.id_participante} | Rol: ${p.filiacion_cat}`,
    `Vector: ${vector.join(", ")}`,
    `+4: ${p.extremos_mas4.map(x => `#${x.id} (${x.justificacion})`).join(" | ")}`,
    `-4: ${p.extremos_menos4.map(x => `#${x.id} (${x.justificacion})`).join(" | ")}`,
    p.comentario_general ? `Comentario: ${p.comentario_general}` : ""
  ].filter(Boolean).join("\n");

  navigator.clipboard.writeText(txt).then(() => {
    mostrarToast("Resumen copiado al portapapeles.", "ok");
  });
}

function reiniciarParaNuevoParticipante() {
  if (!confirm("¿Borrar el progreso guardado en este navegador para registrar un nuevo participante?")) return;
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
}

/* ---------------- UTILIDADES ---------------- */
function mostrarToast(msg, tipo = "") {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.className = "toast" + (tipo ? " " + tipo : "");
  el.style.display = "block";
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => { el.style.display = "none"; }, 3400);
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

document.addEventListener("DOMContentLoaded", initApp);
