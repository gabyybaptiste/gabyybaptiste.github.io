// Boda Gabriela & Baptiste · servicio de la invitación (https://gabyybaptiste.github.io)
// - Guarda las confirmaciones en la hoja "Confirmaciones" y avisa por correo.
// - Recibe fotos y clips de los invitados en carpetas de Drive.
// Todo queda dentro de la carpeta "Boda Gabriela & Baptiste" de la cuenta donde se instala.

const AVISAR_TAMBIEN = [];            // correos extra que reciben el aviso de confirmación, ej. ['gaby@gmail.com']
const ORIGEN = 'https://gabyybaptiste.github.io';
const MAX_FOTO = 40 * 1024 * 1024;    // 40 MB
const MAX_VIDEO = 400 * 1024 * 1024;  // 400 MB (un clip de 30 s en 4K pesa ~200 MB)

// ---------- Instalación (ejecutar UNA vez desde el editor: función «configurar») ----------
function configurar() {
  const c = carpetas_();
  Logger.log('Carpeta de la boda: ' + DriveApp.getFolderById(c.raiz).getUrl());
  Logger.log('Hoja de confirmaciones: ' + hoja_().getParent().getUrl());
}

function carpetas_() {
  const props = PropertiesService.getScriptProperties();
  const ok = id => { try { return id && DriveApp.getFolderById(id) && id; } catch (e) { return null; } };
  let raiz = ok(props.getProperty('RAIZ'));
  if (!raiz) { raiz = DriveApp.createFolder('Boda Gabriela & Baptiste').getId(); props.setProperty('RAIZ', raiz); }
  const sub = (clave, nombre) => {
    let id = ok(props.getProperty(clave));
    if (!id) { id = DriveApp.getFolderById(raiz).createFolder(nombre).getId(); props.setProperty(clave, id); }
    return id;
  };
  return { raiz: raiz, fotos: sub('FOTOS', 'Fotos de invitados'), videos: sub('VIDEOS', 'Clips de invitados') };
}

function hoja_() {
  const props = PropertiesService.getScriptProperties();
  let ss = null;
  const id = props.getProperty('SHEET_ID');
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('Confirmaciones · Boda Gabriela & Baptiste');
    props.setProperty('SHEET_ID', ss.getId());
    DriveApp.getFileById(ss.getId()).moveTo(DriveApp.getFolderById(carpetas_().raiz));
    const sh = ss.getSheets()[0];
    sh.setName('Confirmaciones');
    sh.getRange('A1:F1').setValues([['Fecha', 'Nombre o familia', '¿Asiste?', 'Personas', 'Mensaje', 'Idioma']])
      .setFontWeight('bold').setBackground('#4e5878').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    [150, 220, 80, 80, 360, 70].forEach((w, i) => sh.setColumnWidth(i + 1, w));
    sh.getRange('H1').setValue('Resumen').setFontWeight('bold');
    sh.getRange('H2:I4').setFormulas([
      ['="Personas que asisten"', '=SUMIF(C2:C,"Sí",D2:D)'],
      ['="Respuestas Sí"', '=COUNTIF(C2:C,"Sí")'],
      ['="Respuestas No"', '=COUNTIF(C2:C,"No")']
    ]);
    sh.setColumnWidth(8, 180);
  }
  return ss.getSheetByName('Confirmaciones');
}

// ---------- Web ----------
function doGet() { return json_({ ok: true, servicio: 'boda-gyb' }); }

function doPost(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.accion === 'subir') return json_(subir_(p));
    return json_(confirmar_(p));
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function limpio_(v, max) {
  let s = String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // evita que se interprete como fórmula
  return s;
}

function confirmar_(p) {
  const nombre = limpio_(p.nombre, 120);
  if (!nombre) return { ok: false, error: 'sin nombre' };
  const asiste = p.asiste === 'no' ? 'No' : 'Sí';
  const personas = asiste === 'Sí' ? Math.max(1, Math.min(20, parseInt(p.personas, 10) || 1)) : 0;
  const mensaje = limpio_(p.mensaje, 1000);
  const idioma = p.idioma === 'fr' ? 'FR' : 'ES';

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let sh;
  try { sh = hoja_(); sh.appendRow([new Date(), nombre, asiste, personas, mensaje, idioma]); }
  finally { lock.releaseLock(); }

  try {
    const para = [Session.getEffectiveUser().getEmail()].concat(AVISAR_TAMBIEN).filter(String).join(',');
    const asunto = asiste === 'Sí'
      ? '✅ ' + nombre + ' confirmó (' + personas + (personas > 1 ? ' personas' : ' persona') + ')'
      : '❌ ' + nombre + ' no podrá asistir';
    const cuerpo = 'Nueva respuesta en la invitación de Gabriela & Baptiste\n\n' +
      'Nombre o familia: ' + nombre + '\n' +
      '¿Asiste?: ' + asiste + '\n' +
      (asiste === 'Sí' ? 'Personas: ' + personas + '\n' : '') +
      (mensaje ? 'Mensaje: ' + mensaje + '\n' : '') +
      'Idioma: ' + idioma + '\n\n' +
      'Lista completa: ' + sh.getParent().getUrl();
    MailApp.sendEmail({ to: para, subject: asunto, body: cuerpo, name: 'Invitación Gabriela & Baptiste' });
  } catch (err) { /* si el correo falla, la respuesta ya quedó guardada */ }

  return { ok: true };
}

// Abre una subida «reanudable» en Drive; el teléfono del invitado manda el archivo directo a esa dirección.
function subir_(p) {
  const tipo = String(p.tipo || '');
  const tam = parseInt(p.tam, 10) || 0;
  const esFoto = /^image\//.test(tipo), esVideo = /^video\//.test(tipo);
  if (!esFoto && !esVideo) return { ok: false, error: 'tipo no permitido' };
  if (tam <= 0 || tam > (esFoto ? MAX_FOTO : MAX_VIDEO)) return { ok: false, error: 'tamaño no permitido' };
  const c = carpetas_();
  const quien = limpio_(p.quien, 60).replace(/^'/, '').replace(/[\\/:*?"<>|]/g, '') || 'Invitado';
  const ext = (String(p.nombre || '').match(/\.[A-Za-z0-9]{1,5}$/) || [''])[0];
  const fecha = Utilities.formatDate(new Date(), 'America/Mexico_City', 'yyyy-MM-dd HH.mm.ss');
  const meta = { name: fecha + ' · ' + quien + ext, parents: [esFoto ? c.fotos : c.videos], mimeType: tipo };
  const r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable', {
    method: 'post', contentType: 'application/json; charset=UTF-8', payload: JSON.stringify(meta), muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': tipo, 'X-Upload-Content-Length': String(tam), Origin: ORIGEN }
  });
  const url = r.getHeaders()['Location'] || r.getHeaders()['location'];
  if (r.getResponseCode() !== 200 || !url) return { ok: false, error: 'drive ' + r.getResponseCode() };
  return { ok: true, url: url };
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
