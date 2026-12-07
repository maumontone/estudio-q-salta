/* ============================================================================
   MOTOR INTERACTIVO DE LA ENCUESTA Q — CODIFICACIÓN DIRECTA SOBRE LA GRILLA
   ============================================================================
   Flujo ágil:
   - Paso 0: Portada y datos anonimizados
   - Paso 1: Codificación directa sobre la Grilla Q (-4 a +4) con:
       * Ubicación en 1 clic desde el panel de foco superior (o Drag & Drop)
       * Movimiento a columna libre en 2 clics
       * Intercambio directo (SWAP) entre tarjetas en 2 clics (o arrastrando
         una tarjeta encima de otra, incluso si la columna está llena)
   - Paso 2: Entrevista post-sort breve (+4 y -4)
   - Paso 3: Envío automático a Google Sheets + respaldo CSV/JSON
   ============================================================================ */

const STORAGE_KEY = "qsort_salta_v2_direct_state";

let state = {
  pasoActual: 0,
  inicioTimestamp: null,
  participante: {
    idInterna: "",
    filiacionCat: "",
    filiacionDetalle: "",
    consentimiento: false
  },
  ordenPresentacion: [], // Orden aleatorio de IDs (1..35)
  grilla: {},            // score ("-4".."+4") -> array de stmtIds
  justificaciones: {},   // stmtId -> string
  comentarioFinal: "",
  enviado: false
};

let tarjetaActiva = null;   // stmtId actualmente seleccionada (puede ser pendiente o ya ubicada en grilla)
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
  document.getElementById("uiConsignaGrilla").textContent = CONFIG_ESTUDIO.consignaGrilla;
  document.getElementById("uiConsignaEntrevista").textContent = CONFIG_ESTUDIO.consignaEntrevista;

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

  for (let i = 0; i <= 3; i++) {
    const sec = document.getElementById("step-" + i);
    if (sec) sec.classList.toggle("active", i === numPaso);
  }

  const labels = ["Inicio", "Paso 1 / 2 · Grilla Q", "Paso 2 / 2 · Entrevista", "Finalizado"];
  document.getElementById("uiStepBadge").textContent = labels[numPaso] || "";

  for (let i = 0; i < 3; i++) {
    const dot = document.getElementById("dot-" + i);
    if (!dot) continue;
    dot.className = "step-dot" + (i < numPaso ? " done" : (i === numPaso ? " active" : ""));
  }

  if (numPaso === 1) {
    asegurarTarjetaActivaValida();
    renderPasoGrilla();
  }
  if (numPaso === 2) renderPasoEntrevista();

  if (scrollArriba) window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------------- PASO 0: PORTADA ---------------- */
function iniciarGrilla() {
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

/* ---------------- PASO 1: CODIFICACIÓN DIRECTA SOBRE LA GRILLA Q ---------------- */
function getUbicacionEnGrilla(stmtId) {
  const numId = Number(stmtId);
  for (const col of CONFIG_GRILLA) {
    if ((state.grilla[col.score] || []).includes(numId)) return col.score;
  }
  return null;
}

function getPendientes() {
  const ubicadas = new Set();
  CONFIG_GRILLA.forEach(c => (state.grilla[c.score] || []).forEach(id => ubicadas.add(id)));
  return state.ordenPresentacion.filter(id => !ubicadas.has(id));
}

function totalUbicadasEnGrilla() {
  return CONFIG_GRILLA.reduce((acc, col) => acc + (state.grilla[col.score] ? state.grilla[col.score].length : 0), 0);
}

function asegurarTarjetaActivaValida() {
  const pendientes = getPendientes();
  if (tarjetaActiva === null) {
    if (pendientes.length > 0) tarjetaActiva = pendientes[0];
  } else {
    // Si ya no existe, tomar primera pendiente
    if (!getStmt(tarjetaActiva)) {
      tarjetaActiva = pendientes.length > 0 ? pendientes[0] : null;
    }
  }
}

function renderPasoGrilla() {
  const totalUbicadas = totalUbicadasEnGrilla();
  const totalFrases = Q_SET.length;
  const pendientes = getPendientes();

  document.getElementById("p1ContadorUbicadas").textContent = `Ubicadas: ${totalUbicadas} / ${totalFrases}`;
  document.getElementById("p1PendientesCount").textContent = pendientes.length;

  const btnEnt = document.getElementById("btnIrEntrevista");
  btnEnt.disabled = (totalUbicadas !== totalFrases);
  btnEnt.textContent = totalUbicadas === totalFrases
    ? "Continuar a la entrevista breve →"
    : `Continuar a la entrevista breve (${totalUbicadas}/${totalFrases}) →`;

  renderDockActivo(pendientes);
  renderGrillaBoard();
  renderBandejaPendientes(pendientes);
}

function renderDockActivo(pendientes) {
  const dock = document.getElementById("activeDock");
  const badge = document.getElementById("dockBadge");
  const title = document.getElementById("dockTitle");
  const textEl = document.getElementById("dockText");
  const hintEl = document.getElementById("dockHint");
  const btnPrev = document.getElementById("btnDockPrev");
  const btnNext = document.getElementById("btnDockNext");
  const btnQuitar = document.getElementById("btnDevolverBandeja");
  const picker = document.getElementById("quickColPicker");

  // Si todas las 35 están ubicadas y ninguna está seleccionada para editar
  if (tarjetaActiva === null && pendientes.length === 0) {
    dock.classList.remove("mode-edit");
    badge.className = "focus-pill";
    badge.textContent = "Grilla completa (35 / 35)";
    title.textContent = "¡Todas las afirmaciones fueron ubicadas!";
    textEl.textContent = "Puede revisar sus elecciones tocando cualquier tarjeta de la grilla para leerla completa, moverla o intercambiarla en 2 clics, o continuar directamente a la entrevista breve.";
    hintEl.textContent = "";
    btnPrev.style.display = "none";
    btnNext.style.display = "none";
    btnQuitar.style.display = "none";
    picker.innerHTML = "";
    return;
  }

  if (tarjetaActiva === null && pendientes.length > 0) {
    tarjetaActiva = pendientes[0];
  }

  const stmt = getStmt(tarjetaActiva);
  const actualScore = getUbicacionEnGrilla(tarjetaActiva);
  const enGrilla = actualScore !== null;

  dock.classList.toggle("mode-edit", enGrilla);
  badge.className = "focus-pill" + (enGrilla ? " edit" : "");

  if (enGrilla) {
    badge.textContent = `Editando · En columna ${actualScore}`;
    title.textContent = `Frase #${stmt.id}`;
    hintEl.textContent = "Toca otra columna libre para moverla, o toca directamente otra tarjeta en la grilla para intercambiarlas (swap):";
    btnPrev.style.display = "none";
    btnNext.style.display = "none";
    btnQuitar.style.display = "inline-flex";
  } else {
    const idxPend = pendientes.indexOf(tarjetaActiva);
    badge.textContent = `Pendiente ${idxPend + 1} de ${pendientes.length}`;
    title.textContent = `Frase #${stmt.id}`;
    hintEl.textContent = "1 clic en la columna (-4 a +4) para ubicarla (o toca cualquier tarjeta ya ubicada en la grilla para leerla, moverla o intercambiarla):";
    btnPrev.style.display = pendientes.length > 1 ? "inline-flex" : "none";
    btnNext.style.display = pendientes.length > 1 ? "inline-flex" : "none";
    btnQuitar.style.display = "none";
  }

  textEl.textContent = stmt.texto;

  picker.innerHTML = CONFIG_GRILLA.map(col => {
    const usados = state.grilla[col.score].length;
    const esActual = actualScore === col.score;
    const lleno = usados >= col.cupo && !esActual;
    return `
      <button class="qcp-btn ${col.clase} ${lleno ? 'full' : ''} ${esActual ? 'current-col' : ''}"
              onclick="ubicarEnColumna(${stmt.id}, '${col.score}')"
              title="${lleno ? 'Columna llena: toca una tarjeta de esa columna para intercambiarla' : 'Ubicar en ' + col.score}">
        <span>${col.score}</span>
        <small>${usados}/${col.cupo}</small>
      </button>
    `;
  }).join("");
}

function navegarPendiente(delta) {
  const pendientes = getPendientes();
  if (pendientes.length === 0) return;
  let idx = pendientes.indexOf(tarjetaActiva);
  if (idx === -1) idx = 0;
  idx = (idx + delta + pendientes.length) % pendientes.length;
  tarjetaActiva = pendientes[idx];
  renderPasoGrilla();
}

/* Clic sobre una tarjeta YA UBICADA en la grilla:
   - Si no hay ninguna seleccionada -> la selecciona para leer/mover/intercambiar.
   - Si ya estaba seleccionada esa misma -> deselecciona (vuelve a la siguiente pendiente si queda).
   - Si había OTRA tarjeta activa (ya sea de otra columna o de pendientes) -> ¡INTERCAMBIO (SWAP) EN 2 CLICS! */
function clickTarjetaEnGrilla(clickedId) {
  const targetId = Number(clickedId);

  if (tarjetaActiva === targetId) {
    // Deseleccionar: volver a la siguiente pendiente o quedar en modo grilla completa
    const pendientes = getPendientes();
    tarjetaActiva = pendientes.length > 0 ? pendientes[0] : null;
    renderPasoGrilla();
    return;
  }

  const activaEnGrilla = tarjetaActiva !== null ? getUbicacionEnGrilla(tarjetaActiva) : null;

  // Caso A: El usuario había seleccionado una tarjeta de la grilla y ahora toca OTRA tarjeta de la grilla -> SWAP directo
  if (tarjetaActiva !== null && activaEnGrilla !== null) {
    intercambiarTarjetas(tarjetaActiva, targetId);
    return;
  }

  // Caso B: El usuario está revisando/editando o quiere simplemente ver esa tarjeta en el dock -> seleccionarla!
  // (Así, si tenía una pendiente automática en el dock y toca una tarjeta de la grilla para leerla o cambiarla,
  //  primero la selecciona en el dock en vez de reemplazarla por accidente. Luego el 2° clic en otra columna o tarjeta la mueve/intercambia!)
  tarjetaActiva = targetId;
  renderPasoGrilla();
}

function intercambiarTarjetas(idA, idB) {
  const numA = Number(idA);
  const numB = Number(idB);
  if (numA === numB) return;

  const colA = getUbicacionEnGrilla(numA);
  const colB = getUbicacionEnGrilla(numB);

  if (colA !== null && colB !== null) {
    // Ambas están en la grilla -> intercambiar sus lugares exactos
    const idxA = state.grilla[colA].indexOf(numA);
    const idxB = state.grilla[colB].indexOf(numB);
    if (colA === colB) {
      state.grilla[colA][idxA] = numB;
      state.grilla[colA][idxB] = numA;
    } else {
      state.grilla[colA][idxA] = numB;
      state.grilla[colB][idxB] = numA;
    }
    mostrarToast(`Intercambiadas: #${numA} (${colB}) ⇄ #${numB} (${colA})`, "ok");
  } else if (colA === null && colB !== null) {
    // A venía de pendientes (vía Drag & Drop sobre B) -> A toma el lugar de B y B pasa a pendientes
    const idxB = state.grilla[colB].indexOf(numB);
    state.grilla[colB][idxB] = numA;
    mostrarToast(`#${numA} ubicada en ${colB} (#${numB} volvió a pendientes)`, "ok");
  } else if (colA !== null && colB === null) {
    const idxA = state.grilla[colA].indexOf(numA);
    state.grilla[colA][idxA] = numB;
    mostrarToast(`#${numB} ubicada en ${colA} (#${numA} volvió a pendientes)`, "ok");
  }

  const pendientes = getPendientes();
  tarjetaActiva = pendientes.length > 0 ? pendientes[0] : null;
  guardarEstado();
  renderPasoGrilla();
}

function ubicarEnColumna(stmtId, targetScore) {
  const numId = Number(stmtId);
  const colDef = CONFIG_GRILLA.find(c => c.score === targetScore);
  if (!colDef) return;

  const actualScore = getUbicacionEnGrilla(numId);
  if (actualScore === targetScore) {
    const pendientes = getPendientes();
    tarjetaActiva = pendientes.length > 0 ? pendientes[0] : null;
    renderPasoGrilla();
    return;
  }

  if (state.grilla[targetScore].length >= colDef.cupo) {
    mostrarToast(`La columna ${targetScore} está llena (${colDef.cupo}/${colDef.cupo}). Para cambiarla, toca directamente la tarjeta de ${targetScore} que quieras intercambiar.`, "error");
    return;
  }

  if (actualScore !== null) {
    state.grilla[actualScore] = state.grilla[actualScore].filter(id => id !== numId);
  }

  state.grilla[targetScore].push(numId);

  // Avanzar automáticamente a la siguiente pendiente para máxima velocidad (1 clic por frase)
  const pendientes = getPendientes();
  tarjetaActiva = pendientes.length > 0 ? pendientes[0] : null;
  guardarEstado();
  renderPasoGrilla();
}

function devolverActivaABandeja() {
  if (tarjetaActiva === null) return;
  const actualScore = getUbicacionEnGrilla(tarjetaActiva);
  if (actualScore !== null) {
    state.grilla[actualScore] = state.grilla[actualScore].filter(id => id !== tarjetaActiva);
    mostrarToast(`Frase #${tarjetaActiva} quitada de ${actualScore}.`);
  }
  // Dejar esa misma frase activa en el dock por si quiere reubicarla de inmediato
  guardarEstado();
  renderPasoGrilla();
}

function seleccionarDesdeBandeja(stmtId) {
  tarjetaActiva = Number(stmtId);
  renderPasoGrilla();
  document.getElementById("activeDock").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function vaciarGrilla() {
  if (totalUbicadasEnGrilla() === 0) return;
  if (!confirm("¿Seguro que desea vaciar todas las frases ubicadas en la grilla?")) return;
  CONFIG_GRILLA.forEach(col => { state.grilla[col.score] = []; });
  const pendientes = getPendientes();
  tarjetaActiva = pendientes.length > 0 ? pendientes[0] : null;
  guardarEstado();
  renderPasoGrilla();
}

function renderGrillaBoard() {
  const board = document.getElementById("qGridBoard");
  const activaEnGrilla = tarjetaActiva !== null && getUbicacionEnGrilla(tarjetaActiva) !== null;

  board.innerHTML = CONFIG_GRILLA.map(col => {
    const ids = state.grilla[col.score] || [];
    const completo = ids.length === col.cupo;

    let slotsHtml = "";
    for (let i = 0; i < col.cupo; i++) {
      const id = ids[i];
      if (id !== undefined) {
        const stmt = getStmt(id);
        const isSel = tarjetaActiva === id;
        const swapCls = (activaEnGrilla && !isSel) ? "swap-ready" : "";
        slotsHtml += `
          <div class="q-slot filled col-${col.clase} ${isSel ? 'is-selected' : ''} ${swapCls}"
               draggable="true"
               ondragstart="onDragStart(event, ${id})"
               ondragover="onCardDragOver(event)"
               ondragleave="onCardDragLeave(event)"
               ondrop="onDropOnCard(event, ${id})"
               onclick="clickTarjetaEnGrilla(${id})"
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

/* Drag & Drop nativo para PC (con soporte de Swap al soltar encima de otra tarjeta) */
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

function onCardDragOver(ev) {
  ev.preventDefault();
  ev.stopPropagation();
  ev.currentTarget.classList.add("drag-over-card");
}

function onCardDragLeave(ev) {
  ev.currentTarget.classList.remove("drag-over-card");
}

function onDropOnCard(ev, targetCardId) {
  ev.preventDefault();
  ev.stopPropagation();
  ev.currentTarget.classList.remove("drag-over-card");
  const draggedId = Number(ev.dataTransfer.getData("text/plain"));
  if (!isNaN(draggedId) && draggedId !== Number(targetCardId)) {
    intercambiarTarjetas(draggedId, targetCardId);
  }
}

function renderBandejaPendientes(pendientes) {
  const cardSec = document.getElementById("traySectionCard");
  const cont = document.getElementById("trayCardsContainer");

  if (pendientes.length === 0) {
    cardSec.style.display = "none";
    return;
  }

  cardSec.style.display = "block";
  cont.innerHTML = pendientes.map(id => {
    const stmt = getStmt(id);
    const isSel = tarjetaActiva === id;
    return `
      <div class="tray-card ${isSel ? 'is-selected' : ''}"
           draggable="true"
           ondragstart="onDragStart(event, ${id})"
           onclick="seleccionarDesdeBandeja(${id})">
        <div class="tray-card-head">
          <span style="color:var(--color-primario);">Frase #${id}</span>
          ${isSel ? '<span style="color:var(--color-primario); font-size:0.72rem;">● En foco arriba</span>' : ''}
        </div>
        <div class="tray-card-text">${escapeHtml(stmt.texto)}</div>
      </div>
    `;
  }).join("");
}

/* ---------------- PASO 2: ENTREVISTA POST-SORT ---------------- */
function renderPasoEntrevista() {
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

/* ---------------- PASO 3: ENVÍO Y EXPORTACIÓN ---------------- */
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
    puntajes_qset: scoresPorId,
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
    comentario_general: state.comentarioFinal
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
  irAPaso(3);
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
