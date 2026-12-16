/**
 * ============================================================================
 * SCRIPT DE GOOGLE APPS SCRIPT PARA RECIBIR RESPUESTAS EN GOOGLE SHEETS
 * ============================================================================
 * INSTRUCCIONES (3 minutos):
 * 1. Crea una hoja de cálculo nueva en tu Google Drive (ej. "Respuestas_Q_Salta").
 * 2. En el menú superior ve a: Extensiones -> Apps Script.
 * 3. Borra el contenido que aparece y pega TODO este código. Guarda (Ctrl+S).
 * 4. Arriba a la derecha clic en "Implementar" -> "Nueva implementación".
 * 5. En tipo elige "Aplicación web":
 *      - Ejecutar como: "Yo"
 *      - Quién tiene acceso: "Cualquier usuario"
 * 6. Clic en "Implementar", autoriza los permisos y COPIA la "URL de la aplicación web".
 * 7. Pega esa URL en el archivo config.js dentro de GOOGLE_SCRIPT_URL.
 */

function doPost(e) {
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    var data = JSON.parse(e.postData.contents);

    // Crear encabezados automáticamente si la hoja está vacía
    if (sheet.getLastRow() === 0) {
      var headers = [
        "Timestamp_Servidor",
        "Timestamp_Fin",
        "Duracion_Seg",
        "ID_Participante",
        "Pertenencia_Rol_Libre",
        "Contexto_Opcional"
      ];
      for (var i = 1; i <= 35; i++) {
        headers.push("Q" + ("0" + i).slice(-2));
      }
      headers.push(
        "Mas4_Frase1_ID", "Mas4_Frase1_Justif",
        "Mas4_Frase2_ID", "Mas4_Frase2_Justif",
        "Menos4_Frase1_ID", "Menos4_Frase1_Justif",
        "Menos4_Frase2_ID", "Menos4_Frase2_Justif",
        "Comentario_General",
        "JSON_Completo"
      );
      sheet.appendRow(headers);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
    }

    var row = [
      new Date(),
      data.timestamp_fin || "",
      data.duracion_seg || "",
      data.id_participante || "",
      data.pertenencia_rol || "",
      data.contexto_opcional || ""
    ];

    var puntajes = data.puntajes_qset || {};
    for (var j = 1; j <= 35; j++) {
      var val = puntajes[String(j)];
      row.push(val !== undefined ? val : "");
    }

    var m4 = data.extremos_mas4 || [];
    var n4 = data.extremos_menos4 || [];

    row.push(
      m4[0] ? m4[0].id : "", m4[0] ? m4[0].justificacion : "",
      m4[1] ? m4[1].id : "", m4[1] ? m4[1].justificacion : "",
      n4[0] ? n4[0].id : "", n4[0] ? n4[0].justificacion : "",
      n4[1] ? n4[1].id : "", n4[1] ? n4[1].justificacion : "",
      data.comentario_general || "",
      JSON.stringify(data)
    );

    sheet.appendRow(row);

    return ContentService
      .createTextOutput(JSON.stringify({ status: "ok" }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: "error", message: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
