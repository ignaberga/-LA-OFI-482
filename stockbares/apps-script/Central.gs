// ============================================================
// STOCK DE BARES - Codigo CENTRAL (uno solo para todos los bares)
// ============================================================
// Va pegado en UNA planilla, la central ("Sistema Bares"). Las planillas
// de cada bar quedan solo con datos, sin codigo: este codigo las abre y
// les escribe. Cuando haya que actualizar algo, se pega aca y anda para
// todos los bares.
//
// Hojas de la planilla central (se crean solas):
//   - "Bares": un renglon por bar. Bar | Planilla (el link de la planilla
//     del bar) | WhatsApp del dueño (a quien le llegan los pedidos para
//     aprobar, con codigo de pais: 5493511234567).
//   - "Personas": quien usa la app. Persona | Rol (Administrador o
//     Encargado) | Bares ("Todos" o el nombre del bar; varios separados
//     por coma) | Clave | Link de instalacion. La Clave y el Link los arma
//     el menu "Stock bares > Armar links de instalacion".
//   - "Maestro" (desde noviembre 2026): Producto | Categoria | Familia |
//     Unidad | Proveedor 1 | Proveedor 2 | Proveedor 3, un renglon por
//     producto. De ahi salen los productos y proveedores de los pedidos
//     (iguales para todos los bares). Se completa a mano; el menu
//     "Revisar Maestro" pone las listas y arma la hoja "Faltan en el
//     Maestro" (no agrega nada solo). Ya no se cargan compras ni se usan
//     precios: las hojas de compras de abajo quedan de antes.
//   - "Compras <Bar>" (una por bar, ej. "Compras Archie"): se pega el
//     detalle de compras de Cuccina de ese bar, tal cual sale. Se usan las
//     columnas Fecha Documento, Razon Social (proveedor), Descripcion y
//     Precio Unitario (columna H). De cada producto vale la ultima compra,
//     de cualquier bar (los proveedores son los mismos). Lo bonificado al
//     100 % y las notas de credito no cuentan como precio.
//   - "Compras Felicidad e Industrias" (o cualquier "Compras ..."): el
//     reporte de compras de los bares que comparten Cuccina, desglosado
//     por bar (GRUPO2 = fecha, SUBGRUPO2 = bar, CODIGO, DENOMINACION).
//     De ahi sale el precio (el de la ultima compra). No trae proveedor.
//   - "Proveedores Felicidad e Industrias": el mismo reporte desglosado
//     por proveedor (GRUPO2 = proveedor). Solo sirve para saber a quien se
//     le compra cada codigo: de ahi no sale ningun precio ni producto.
//   - "Proveedores de bebida": a quienes se les compra bebida (para saber
//     que es bebida en los reportes que no traen Familia). Se corrige a mano.
//   - "Equivalencias": Nombre en compras | Producto del stock. Para cuando
//     Cuccina lo llama distinto que el stock (el nombre que vale es el del
//     stock). Un mismo nombre de compras puede ir en varios renglones (uno
//     por cada producto de distintos bares). "No es stock" = no preguntar
//     mas por ese (flete, etc.).
//
// En la planilla de cada bar este codigo usa (y crea si faltan): Conteos,
// Catalogo, Resumen, Config, Cierres y Pedidos.
//
// Seguridad: cada persona entra con su Clave (va dentro de su link). Un
// encargado solo puede leer y escribir el bar que tiene en "Bares", y solo
// puede cargar stock, cerrarlo y hacer pedidos. Los Administradores pueden
// todo en todos los bares.
//
// Para que la app ande rapido, lo que casi no cambia (Personas, Bares y
// los precios de cada bar) queda en una memoria rapida de Google
// (CacheService) un rato. Se borra sola cuando se edita la planilla
// central a mano (onEdit) o cuando el codigo cambia algo.
//
// Este archivo es una copia de respaldo: el que funciona de verdad es el
// pegado en la planilla central. La direccion /exec NUNCA va en el
// repositorio.
//
// COMO INSTALARLO DESDE CERO:
// 1. Crear la planilla "Sistema Bares".
// 2. Extensiones > Apps Script. Borrar lo que haya, pegar este archivo
//    completo y guardar.
// 3. Implementar > Nueva implementacion > tipo "Aplicacion web".
//      - Ejecutar como: Yo
//      - Quien tiene acceso: Cualquier usuario
//    Autorizar los permisos que pide Google.
// 4. Volver a la planilla y recargarla: aparece el menu "Stock bares".
//    Completar las hojas Bares y Personas y usar "Armar links de
//    instalacion" (la primera vez pide la URL /exec de la implementacion:
//    queda guardada en la hoja Ajustes).
//
// COMO ACTUALIZARLO (sin que cambien los links):
// 1. Extensiones > Apps Script, borrar todo, pegar este archivo y guardar.
// 2. Arriba, al lado de "Ejecutar", elegir la funcion "autorizar" y tocar
//    Ejecutar. Si Google pide permisos, aceptarlos (es la cuenta propia).
// 3. Implementar > Gestionar implementaciones > lapiz > Version: "Nueva
//    version" > Implementar. (NO "Nueva implementacion".)
// ============================================================

const APP_URL = "https://ignaberga.github.io/-LA-OFI-482/stockbares/";

const ROL_ADMIN = "Administrador";
const ROL_ENCARGADO = "Encargado";
// Que puede hacer cada rol (acciones que manda la app).
const ACCIONES_ROL = {
  "Administrador": ["add", "cerrar", "reabrir", "delete_dia", "delete_carga", "replace_carga", "product_set",
    "product_remove", "config_add", "config_remove", "pedido_add", "pedido_edit", "pedido_delete", "equiv_set", "maestro_prov"],
  "Encargado": ["add", "cerrar", "pedido_add", "pedido_edit", "pedido_delete", "maestro_prov"]
};

const SHEET_BARES = "Bares";
const SHEET_PERSONAS = "Personas";
const SHEET_EQUIV = "Equivalencias";
const EQUIV_HEADERS = ["Nombre en compras", "Producto del stock"];
// Los reportes de Felicidad e Industrias no dicen que es bebida: es bebida
// lo que se le compra a uno de estos proveedores (alcanza con una parte del
// nombre). La hoja se puede corregir a mano.
const SHEET_PROV_BEBIDA = "Proveedores de bebida";
const PROV_BEBIDA_HEADERS = ["Proveedor (o una parte del nombre)"];
const PROV_BEBIDA_INICIALES = ["MOSTO", "PRINCA", "DILCOR", "MAGNUM", "CCU", "COCA COLA", "QUILMES", "CALVU", "LINDBERG",
  "ATON BEER", "FERMENTUM", "BEMOV", "WINE", "VINOS", "VITIS", "VOCACION", "CATENA", "ZUCARDI", "CINCO RIOS", "BODEGA",
  "SODA", "DIMATO", "HIELO", "AGUA LAS CONDES", "MONSERRAT", "PROVEEDOR BARRA", "LOLA MENTA"];
// Lo que nunca es un producto para pedir, aunque venga de un proveedor de bebidas.
const NO_ES_PRODUCTO_ = /flete|alquiler|servicio|certificado|mano de obra|^envio|comision|evento/i;
const NO_ES_STOCK = "No es stock";
const BARES_HEADERS = ["Bar", "Planilla", "WhatsApp del dueño"];
const PERSONAS_HEADERS = ["Persona", "Rol", "Bares", "Clave", "Link de instalación"];

const SHEET_CONTEOS = "Conteos";
const SHEET_CATALOGO = "Catálogo";
const SHEET_RESUMEN = "Resumen";
const SHEET_CONFIG = "Config";
const SHEET_CIERRES = "Cierres";
const SHEET_PEDIDOS = "Pedidos";

const CONTEO_HEADERS = ["ID","Fecha","Categoría","Grupo","Producto","Código","Cantidad","Unidad","Persona","Nota","Cargado","Carga"];
const COL_CARGA = 11; // Carga, contando desde 0 (antes del Código era la 10)
const CATALOGO_HEADERS = ["Producto","Categoría","Grupo","Unidad","Familia","Contenido"];
const CONFIG_HEADERS = ["Tipo","Valor"];
const CIERRES_HEADERS = ["Fecha","Cerrado por","Cuándo"];
const PEDIDO_HEADERS = ["ID","Fecha","Pedido","Categoría","Proveedor","Producto","Cantidad","Unidad","Precio","Subtotal","Persona","Nota","Cargado"];

const DEFAULT_CONFIG = {
  unidades: ["Botellas","Kilos","Unidades"],
  cantidades: ["500 cc","700 cc","750 cc","1 l","1,5 l"]
};

const RESUMEN_FECHAS = 20;
const BAJA_FUERTE = 0.3;
// Cuantos renglones de pedidos (los mas nuevos) se mandan a la app.
const PEDIDOS_A_LA_APP = 400;
// Cuantos dias de stock (los mas nuevos) se mandan a la app. Los de antes
// quedan en la planilla (Conteos y Resumen); asi el celular no se llena.
const DIAS_A_LA_APP = 60;
// Memoria rapida: Personas y Bares hasta 10 minutos; precios de cada bar
// hasta 6 horas (se borran antes si cambia algo).
const CACHE_SEG = 600;
const CACHE_PRECIOS_SEG = 21600;

// La planilla del bar con la que se esta trabajando en este pedido de la app.
let SS = null;
function ss_() { return SS; }
function central_() { return SpreadsheetApp.getActiveSpreadsheet(); }

// ------------------------------------------------------------
// Planilla central: bares, personas y precios
// ------------------------------------------------------------
function hojaCentral_(name, headers) {
  const c = central_();
  let sh = c.getSheetByName(name);
  if (!sh) {
    sh = c.insertSheet(name);
    if (headers) {
      sh.appendRow(headers);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, headers.length).setFontWeight("bold");
    }
  }
  return sh;
}

function filasCentral_(name) {
  const sh = central_().getSheetByName(name);
  if (!sh) return [];
  return sh.getDataRange().getValues().slice(1);
}

// Memoria rapida (CacheService). Si falla, se lee la planilla como siempre.
// Lo que ya se pidio en este pedido de la app queda en CACHE_LEIDO_.
let CACHE_LEIDO_ = {};
function cache_() { try { return CacheService.getScriptCache(); } catch (e) { return null; } }
function cacheGet_(k) {
  if (k in CACHE_LEIDO_) return CACHE_LEIDO_[k];
  const c = cache_();
  if (!c) return null;
  try { const v = c.get(k); return v ? JSON.parse(v) : null; } catch (e) { return null; }
}
// Trae varias de una vez (cuesta lo mismo que una).
function cachePrecargar_(ks) {
  const c = cache_();
  if (!c) return;
  try {
    const o = c.getAll(ks);
    ks.forEach(function (k) { CACHE_LEIDO_[k] = o[k] ? JSON.parse(o[k]) : null; });
  } catch (e) {}
}
function cachePut_(k, v, seg) {
  const c = cache_();
  if (!c) return;
  delete CACHE_LEIDO_[k];
  // Lo que pasa de 100 KB no entra: se calcula cada vez.
  try { c.put(k, JSON.stringify(v), seg); } catch (e) {}
}
function cacheBorrar_(ks) {
  ks.forEach(function (k) { delete CACHE_LEIDO_[k]; });
  const c = cache_();
  if (!c) return;
  try { c.removeAll(ks); } catch (e) {}
}
// Los precios guardados en la memoria llevan este numero: cuando cambian
// las compras o las Equivalencias, el numero cambia y se calculan de nuevo.
function versionPrecios_() {
  const v = cacheGet_("pv");
  if (v) return v;
  return nuevaVersionPrecios_();
}
function nuevaVersionPrecios_() {
  const v = String(Date.now()) + Math.random().toString(36).slice(2, 6);
  cachePut_("pv", v, CACHE_PRECIOS_SEG);
  return v;
}

// Cuando se edita a mano la planilla central, se olvida lo que haya en la
// memoria rapida de esa hoja.
function onEdit(e) {
  try {
    const n = e && e.range ? e.range.getSheet().getName() : "";
    if (n === SHEET_PERSONAS || n === SHEET_BARES) cacheBorrar_(["pb"]);
    if (n === SHEET_EQUIV || n === SHEET_PRECIOS || n === SHEET_MAESTRO || /^(compras|proveedores)\b/i.test(n)) nuevaVersionPrecios_();
    if (n === SHEET_PEDIDOS || (n === SHEET_RESUMEN_PED && e.range.getRow() <= 4)) resumirPedidos_();
  } catch (err) {}
}

// Personas y Bares se leen en cada pedido de la app: se guardan un rato en
// la memoria rapida. fresco = leer la planilla si o si.
let PB_ = null;
function personasYBares_(fresco) {
  if (PB_ && !fresco) return PB_;
  if (!fresco) {
    const c = cacheGet_("pb");
    if (c && Array.isArray(c.bares) && Array.isArray(c.personas)) return (PB_ = c);
  }
  PB_ = { bares: leerBaresHoja_(), personas: leerPersonasHoja_() };
  cachePut_("pb", PB_, CACHE_SEG);
  return PB_;
}

function idDePlanilla_(v) {
  const s = String(v || "").trim();
  const m = s.match(/\/d\/([a-zA-Z0-9_-]{20,})/);
  return m ? m[1] : s;
}

function leerBares_() { return personasYBares_().bares; }
function leerPersonas_() { return personasYBares_().personas; }

function leerBaresHoja_() {
  return filasCentral_(SHEET_BARES).filter(function (r) { return String(r[0]).trim() !== ""; }).map(function (r) {
    return { nombre: String(r[0]).trim(), id: idDePlanilla_(r[1]), whatsapp: String(r[2] || "").replace(/[^0-9]/g, "") };
  });
}

function leerPersonasHoja_() {
  return filasCentral_(SHEET_PERSONAS).filter(function (r) { return String(r[0]).trim() !== ""; }).map(function (r) {
    const rol = /admin/i.test(String(r[1])) ? ROL_ADMIN : ROL_ENCARGADO;
    const bares = String(r[2] || "").split(",").map(function (b) { return b.trim(); }).filter(String);
    return { persona: String(r[0]).trim(), rol: rol, bares: bares, clave: String(r[3] || "").trim() };
  });
}

// Quien es (por su clave) y a que bares puede entrar. null si la clave no
// sirve. Si no la encuentra en la memoria rapida, mira la planilla (puede
// ser alguien recien agregado).
function quien_(clave, fresco) {
  if (!clave) return null;
  const pb = personasYBares_(fresco);
  const p0 = pb.personas.filter(function (x) { return x.clave && x.clave === String(clave); })[0];
  if (!p0) return fresco ? null : quien_(clave, true);
  const p = { persona: p0.persona, rol: p0.rol, bares: p0.bares, clave: p0.clave };
  const todosLosBares = p.bares.some(function (b) { return /^todos$/i.test(b); });
  p.baresPermitidos = pb.bares.filter(function (b) {
    return todosLosBares || p.bares.some(function (x) { return x.toLowerCase() === b.nombre.toLowerCase(); });
  });
  p.fresco = !!fresco;
  return p;
}

// La hoja "Compras Archie" es del bar aunque en Bares diga "Archi" o "ARCHIE".
function mismoBar_(a, b) {
  const x = norm_(a).replace(/[^a-z0-9]/g, ""), y = norm_(b).replace(/[^a-z0-9]/g, "");
  if (!x || !y) return false;
  if (x === y) return true;
  const corto = x.length < y.length ? x : y, largo = x.length < y.length ? y : x;
  return corto.length >= 4 && largo.length - corto.length <= 2 && largo.indexOf(corto) === 0;
}

function norm_(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
}

// "$ 12.345,50", "12345.5" o un numero → 12345.5
function precio_(v) {
  if (typeof v === "number") return v;
  let s = String(v || "").replace(/[^0-9.,-]/g, "");
  if (!s) return null;
  if (s.indexOf(",") >= 0) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return isNaN(n) ? null : n;
}

// "02/09/2026", "2026/08/01", una fecha de la planilla o un numero → milisegundos.
function fechaMs_(v) {
  if (isDate_(v)) return v.getTime();
  const t = String(v || "").trim();
  let m = t.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
  m = t.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) return new Date(Number(m[3].length === 2 ? "20" + m[3] : m[3]), Number(m[2]) - 1, Number(m[1])).getTime();
  return 0;
}
function esFecha_(v) { return isDate_(v) || /^\d{4}[\/-]\d{1,2}[\/-]\d{1,2}$/.test(String(v || "").trim()); }

// Hojas "Compras ..." de la planilla central.
function hojasCompras_() {
  return central_().getSheets().filter(function (sh) { return /^compras\b/i.test(sh.getName()); });
}
// La hoja "Proveedores <destino>" (el reporte desglosado por proveedor), si hay.
function hojaProveedores_(destino) {
  const n = norm_("Proveedores " + destino);
  return central_().getSheets().filter(function (sh) { return norm_(sh.getName()) === n; })[0] || null;
}

// Busca la fila de titulos (puede haber renglones de titulo arriba, como en
// el reporte de Felicidad e Industrias) y devuelve las columnas que usamos.
function columnasCompras_(fila) {
  const t = fila.map(norm_);
  const col = function (re) { for (let j = 0; j < t.length; j++) if (re.test(t[j])) return j; return -1; };
  if (col(/^descripcion$|^denominacion$|^producto$|^nombre$|^articulo$/) < 0) return null;
  const primera = function () { for (let i = 0; i < arguments.length; i++) { const c = col(arguments[i]); if (c >= 0) return c; } return -1; };
  return {
    nom: col(/^descripcion$|^denominacion$|^producto$|^nombre$|^articulo$/),
    cod: col(/^codigo$/),
    fecha: primera(/^fecha doc/, /^fecha/),
    prov: col(/razon social|^proveedor/),
    grupos: [col(/^grupo ?2$/), col(/^subgrupo ?2$/)].filter(function (c) { return c >= 0; }),
    cant: primera(/^cantidad$/, /suma de cantidad/),
    total: primera(/^precio total$/, /^total$/, /suma de total/),
    unit: primera(/precio unitario/, /costo/),
    medida: primera(/^u\.? ?medida$/, /^medida$/, /unidad de medida/),
    familia: col(/^familia$/),
    desc: primera(/^descuento item/, /^descuento$/),
    tipo: col(/^tipo/)
  };
}

// Que trae cada columna GRUPO de un reporte: fechas, bares o proveedores
// (se mira lo que dice en los renglones de abajo de los titulos). Una
// columna vacia no trae nada.
function rolesGrupos_(data, i, c, bares) {
  return c.grupos.map(function (j) {
    let fechas = 0, conBar = 0, total = 0;
    for (let k = i + 1; k < data.length && total < 300; k++) {
      if (columnasCompras_(data[k])) break;
      const v = data[k][j];
      if (v === "" || v === null || v === undefined) continue;
      total++;
      if (esFecha_(v)) fechas++;
      else if (bares[norm_(v)]) conBar++;
    }
    return !total ? "" : fechas > total / 2 ? "fecha" : conBar ? "bar" : "prov";
  });
}

// Lee una hoja de compras de Cuccina pegada tal cual. Precio = total ÷
// cantidad (con impuestos). Lo bonificado (total 0), las notas de credito
// y lo que no es de barra no cuentan. GRUPO2/SUBGRUPO2 pueden traer la fecha, el bar o el
// proveedor segun como se saco el reporte: se reconoce por lo que dicen.
function leerCompras_(sh, nombresBares) {
  const data = sh.getDataRange().getValues();
  const bares = {};
  (nombresBares || []).forEach(function (b) { bares[norm_(b)] = b; });
  const origen = sh.getName().replace(/^compras\s*/i, "");
  const out = [];
  let c = null, prov = "";
  for (let i = 0; i < data.length; i++) {
    const r = data[i];
    const cc = columnasCompras_(r);
    if (cc) {
      c = cc; prov = "";
      c.roles = rolesGrupos_(data, i, c, bares);
      continue;
    }
    if (!c) continue;
    const val = function (j) { return j >= 0 && r[j] !== undefined && r[j] !== null ? r[j] : ""; };
    const nombre = String(val(c.nom)).trim();
    let fecha = c.fecha >= 0 ? fechaMs_(val(c.fecha)) : 0, bar = "";
    if (c.prov >= 0 && String(val(c.prov)).trim()) prov = String(val(c.prov)).trim();
    c.grupos.forEach(function (j, n) {
      const v = val(j);
      if (String(v).trim() === "") return;
      if (c.roles[n] === "fecha") fecha = fechaMs_(v);
      else if (c.roles[n] === "bar") bar = bares[norm_(v)] || "";
      else if (c.prov < 0) prov = String(v).trim();
    });
    if (!nombre || /^total/i.test(nombre)) continue;
    // Solo bebidas (e insumos de barra): en los reportes que traen Familia
    // (Archie, Hugo), lo que no es de barra no cuenta. Los que no la traen
    // (Felicidad e Industrias) se usan solo para los productos del catalogo
    // de cada bar, que tiene solo bebidas.
    if (c.familia >= 0 && !/barra/i.test(norm_(val(c.familia)))) continue;
    if (c.desc >= 0 && num_(val(c.desc)) >= 100) continue;
    if (c.tipo >= 0 && /^n\.? ?c\b|credito/i.test(norm_(val(c.tipo)))) continue;
    let precio = null;
    if (c.total >= 0 && c.cant >= 0) {
      const cant = num_(val(c.cant)), tot = precio_(val(c.total));
      if (cant > 0 && tot > 0) precio = tot / cant;
    } else if (c.unit >= 0) {
      precio = precio_(val(c.unit));
    }
    if (!(precio > 0)) continue;
    out.push({
      nombre: nombre,
      cantidad: c.cant >= 0 ? num_(val(c.cant)) : 0,
      codigo: c.cod >= 0 ? String(val(c.cod)).trim() : "",
      proveedor: prov.replace(/\s*\(\d+\)\s*$/, ""),
      precio: Math.round(precio * 100) / 100,
      medida: c.medida >= 0 ? String(val(c.medida)).trim() : "",
      familia: c.familia >= 0 ? String(val(c.familia)).trim() : "",
      fecha: fecha,
      origen: origen,
      bar: bar
    });
  }
  return out;
}

// ------------------------------------------------------------
// Hoja "Precios" (precalculada): la ultima compra de cada producto a cada
// proveedor. Se rearma al cargar compras (o con el menu "Recalcular
// precios"), asi la app no tiene que leer todas las compras cada vez.
// ------------------------------------------------------------
const SHEET_PRECIOS = "Precios";
const PRECIOS_HEADERS = ["Producto (compras)", "Código", "Proveedor", "Precio", "Medida", "Fecha", "Familia", "Origen", "Bares"];

function reconstruirPrecios_() {
  const bares = leerBares_().map(function (b) { return b.nombre; });
  let lista = [];
  hojasCompras_().forEach(function (sh) {
    // Si esa hoja no trae proveedor (Felicidad e Industrias), se busca por
    // codigo en la hoja "Proveedores ..." (el reporte por proveedor). Si a
    // un producto se le compra a varios, queda con cada uno, con el mismo
    // precio (el de la ultima compra).
    const porCodigo = proveedoresPorCodigo_(sh.getName().replace(/^compras\s*/i, ""), bares);
    leerCompras_(sh, bares).forEach(function (x) {
      const provs = !x.proveedor && x.codigo && porCodigo ? porCodigo[x.codigo] : null;
      if (!provs) { lista.push(x); return; }
      provs.forEach(function (v) { lista.push(Object.assign({}, x, { proveedor: v })); });
    });
  });
  const ult = {};
  lista.forEach(function (x, i) {
    const k = [x.origen, x.codigo, norm_(x.nombre), x.proveedor].join("|");
    const prev = ult[k];
    if (!prev || x.fecha >= prev.fecha) {
      const losBares = prev ? prev.bares : {};
      ult[k] = x; x.orden = i; x.bares = losBares;
    }
    if (x.bar) ult[k].bares[x.bar] = true;
  });
  const filas = Object.keys(ult).map(function (k) { return ult[k]; })
    .sort(function (a, b) { return a.nombre.localeCompare(b.nombre) || b.fecha - a.fecha; })
    .map(function (x) {
      return [x.nombre, x.codigo, x.proveedor || "Sin proveedor", x.precio, x.medida, x.fecha ? new Date(x.fecha) : "",
        x.familia, x.origen, Object.keys(x.bares).join(", ")];
    });
  let sh = central_().getSheetByName(SHEET_PRECIOS);
  if (!sh) sh = central_().insertSheet(SHEET_PRECIOS);
  sh.clear();
  lugar_(sh, filas.length + 1, PRECIOS_HEADERS.length);
  sh.getRange(1, 1, 1, PRECIOS_HEADERS.length).setValues([PRECIOS_HEADERS]).setFontWeight("bold");
  if (filas.length) sh.getRange(2, 1, filas.length, PRECIOS_HEADERS.length).setValues(filas);
  sh.setFrozenRows(1);
  PRECIOS_ = null;
  nuevaVersionPrecios_();
  return filas.length;
}

// { codigo: [proveedores, el que mas se compro primero] } segun la hoja
// "Proveedores <destino>". null si no hay hoja.
function proveedoresPorCodigo_(destino, bares) {
  const sh = hojaProveedores_(destino);
  if (!sh) return null;
  const cant = {};
  leerCompras_(sh, bares).forEach(function (x) {
    if (!x.codigo || !x.proveedor) return;
    const c = (cant[x.codigo] = cant[x.codigo] || {});
    c[x.proveedor] = (c[x.proveedor] || 0) + (x.cantidad > 0 ? x.cantidad : 0);
  });
  const out = {};
  Object.keys(cant).forEach(function (k) {
    out[k] = Object.keys(cant[k]).sort(function (a, b) { return cant[k][b] - cant[k][a] || a.localeCompare(b); });
  });
  return out;
}

// (Se lee una sola vez por pedido de la app.)
let PRECIOS_ = null;
function leerPrecios_() {
  if (PRECIOS_) return PRECIOS_;
  let sh = central_().getSheetByName(SHEET_PRECIOS);
  let data = sh ? sh.getDataRange().getValues() : [];
  if (data.length <= 1) {
    if (!hojasCompras_().length) return (PRECIOS_ = []);
    reconstruirPrecios_();
    sh = central_().getSheetByName(SHEET_PRECIOS);
    data = sh.getDataRange().getValues();
  }
  return PRECIOS_ = data.slice(1).filter(function (r) { return String(r[0]).trim(); }).map(function (r) {
    return {
      nombre: String(r[0]).trim(), codigo: String(r[1]).trim(), proveedor: String(r[2] || "Sin proveedor").trim(),
      precio: num_(r[3]), medida: String(r[4] || ""), fecha: fechaMs_(r[5]), familia: String(r[6] || ""),
      origen: String(r[7] || ""), bares: String(r[8] || "").split(",").map(norm_).filter(String)
    };
  });
}

// ------------------------------------------------------------
// Hoja "Maestro" (noviembre 2026): Producto | Categoria | Familia | Unidad
// | Proveedor. Un renglon por producto (por nombre: el codigo no va porque
// cambia segun el Cuccina de cada bar), con UN proveedor (el mismo para
// todos los bares). Estan los productos de los catalogos de todos los
// bares y las bebidas compradas que no estan en ningun catalogo (familia
// "Otros"). La completan Ignacio y Noel a mano; el menu "Armar / completar
// Maestro" agrega los productos que falten y llena lo vacio (categoria,
// familia, unidad y proveedor) con los catalogos y las compras que ya
// estaban cargadas, sin pisar nada de lo escrito. Sin proveedor = amarillo.
// En los pedidos: el proveedor del Maestro manda; ademas del catalogo del
// bar se pueden pedir todos los productos del Maestro de esa categoria
// (cada uno en su familia).
// ------------------------------------------------------------
const SHEET_MAESTRO = "Maestro";
// Hasta 3 proveedores por producto (diciembre 2026): el 1 es el que se pone
// solo en los pedidos; si hay mas, se elige de una lista.
// "Bares" (diciembre 2026): vacio = lo ven todos los bares en los pedidos;
// si dice uno o varios ("Hugo" o "Hugo, Archi"), solo esos.
const MAESTRO_HEADERS = ["Producto", "Categoría", "Familia", "Unidad", "Proveedor 1", "Proveedor 2", "Proveedor 3", "Bares"];
const MAESTRO_PROVS = 3;
const COL_BARES_MAESTRO = 4 + MAESTRO_PROVS; // indice (0 = Producto)
const FAMILIA_OTROS = "Otros";
const SHEET_FALTAN = "Faltan en el Maestro";

// Columnas del Maestro por su titulo (asi se leen tambien las hojas de las
// versiones anteriores: Codigo | Producto | Familia | Proveedor, o con un
// solo "Proveedor").
function colsMaestro_(titulos) {
  const t = (titulos || []).map(norm_);
  const c = function (n) { return t.indexOf(n); };
  const provs = [];
  t.forEach(function (x, i) { if (/^proveedor( \d+)?$/.test(x)) provs.push(i); });
  return { producto: c("producto"), categoria: c("categoria"), familia: c("familia"), unidad: c("unidad"), provs: provs, bares: c("bares") };
}
function filasMaestro_(data) {
  if (!data.length) return [];
  const C = colsMaestro_(data[0]);
  if (C.producto < 0) return [];
  const v = function (r, i) { return i >= 0 ? String(r[i] === null || r[i] === undefined ? "" : r[i]).trim() : ""; };
  return data.slice(1).map(function (r) {
    const provs = [];
    C.provs.forEach(function (i) { const p = v(r, i); if (p && provs.indexOf(p) < 0) provs.push(p); });
    return { producto: v(r, C.producto), categoria: v(r, C.categoria), familia: v(r, C.familia), unidad: v(r, C.unidad), proveedores: provs,
      bares: v(r, C.bares) };
  }).filter(function (x) { return x.producto; });
}

// { filas: [...], porNombre: {nombre normalizado: [proveedores]} }. Si un
// producto quedo repetido, vale el primero. Se guarda en la memoria rapida.
let MAESTRO_ = null;
function leerMaestro_() {
  if (MAESTRO_) return MAESTRO_;
  const k = "ms3|" + versionPrecios_();
  const c = cacheGet_(k);
  if (c && Array.isArray(c.filas)) return (MAESTRO_ = c);
  const sh = central_().getSheetByName(SHEET_MAESTRO);
  const filas = filasMaestro_(sh ? sh.getDataRange().getValues() : []);
  const porNombre = {};
  filas.forEach(function (x) { const n = norm_(x.producto); if (x.proveedores.length && !(n in porNombre)) porNombre[n] = x.proveedores; });
  MAESTRO_ = { filas: filas, porNombre: porNombre };
  cachePut_(k, MAESTRO_, CACHE_PRECIOS_SEG);
  return MAESTRO_;
}
// Categoria de un producto del Maestro: Barra, Cocina, Limpieza o
// Descartables (estas dos ultimas solo para los pedidos; no se cuentan en
// el stock).
function catMaestro_(c) {
  const n = norm_(c);
  return /^cocina|^comida/.test(n) ? "Cocina" : /^limpieza/.test(n) ? "Limpieza" : /^descartable/.test(n) ? "Descartables" : "Barra";
}
function proveedoresMaestro_(m, nombre) { return m.porNombre[norm_(nombre)] || []; }

// Los productos de los pedidos (diciembre 2026): SOLO los del Maestro, los
// mismos para todos los bares (el Catalogo de cada bar queda para el
// stock). El codigo de Cuccina sale del Catalogo de ese bar si el nombre
// coincide.
// Los que en "Bares" nombran otros bares no aparecen.
function barEnLista_(lista, barNombre) {
  const l = String(lista || "").split(/[,;\/]| y /).map(function (x) { return x.trim(); }).filter(String);
  if (!l.length || l.some(function (x) { return /^todos$/i.test(norm_(x)); })) return true;
  if (!barNombre) return true;
  return l.some(function (x) { return mismoBar_(x, barNombre); });
}
function productosParaPedidos_(catalogo, barNombre) {
  const cod = {};
  catalogo.forEach(function (p) { if (p.codigo) cod[norm_(p.nombre)] = p.codigo; });
  const vistos = {};
  return leerMaestro_().filas.filter(function (x) {
    const n = norm_(x.producto);
    if (vistos[n] || !barEnLista_(x.bares, barNombre)) return false;
    return (vistos[n] = true);
  }).map(function (x) {
    return { nombre: x.producto, categoria: catMaestro_(x.categoria), familia: x.familia || FAMILIA_OTROS, unidad: x.unidad,
      codigo: cod[norm_(x.producto)] || "", proveedores: x.proveedores };
  });
}

// Para la app de antes (mientras se actualiza): lo del Maestro que no esta
// en el catalogo del bar.
function otrosParaPedidos_(catalogo, extrasCompras, barNombre) {
  const m = leerMaestro_();
  if (!m.filas.length) return extrasCompras;
  const en = {};
  catalogo.forEach(function (p) { en[norm_(p.nombre)] = true; });
  return productosParaPedidos_(catalogo, barNombre).filter(function (x) { return !en[norm_(x.nombre)]; });
}

// Pasa una hoja Maestro de una version anterior a las columnas de ahora sin
// perder nada de lo escrito (los datos se leen, se vacia y se escriben de
// nuevo). Devuelve las filas ya en el orden de MAESTRO_HEADERS.
function acomodarMaestro_(sh) {
  const data = sh.getDataRange().getValues();
  const filas = filasMaestro_(data).map(function (x) {
    const r = [x.producto, x.categoria, x.familia, x.unidad];
    for (let i = 0; i < MAESTRO_PROVS; i++) r.push(x.proveedores[i] || "");
    // Si una hoja vieja tenia mas proveedores, los de mas se pierden: no
    // pasa, porque antes habia uno solo.
    r.push(x.bares);
    return r;
  });
  const igual = MAESTRO_HEADERS.every(function (h, i) { return norm_(data[0][i]) === norm_(h); });
  // Si solo faltan columnas al final (la hoja de Proveedor 1, 2 y 3 sin
  // "Bares"), se agregan los titulos y no se toca nada mas (asi quedan las
  // listas y colores que ya tenia).
  let prefijo = 0;
  while (prefijo < MAESTRO_HEADERS.length && norm_(data[0][prefijo]) === norm_(MAESTRO_HEADERS[prefijo])) prefijo++;
  const resto = data[0].slice(prefijo).every(function (v) { return !String(v || "").trim(); });
  if (!igual && prefijo >= 5 && resto) {
    lugar_(sh, Math.max(sh.getLastRow(), 1), MAESTRO_HEADERS.length);
    sh.getRange(1, prefijo + 1, 1, MAESTRO_HEADERS.length - prefijo).setValues([MAESTRO_HEADERS.slice(prefijo)]).setFontWeight("bold");
  } else if (!igual) {
    sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).clearDataValidations();
    sh.clearContents();
    lugar_(sh, filas.length + 1, MAESTRO_HEADERS.length);
    sh.getRange(1, 1, 1, MAESTRO_HEADERS.length).setValues([MAESTRO_HEADERS]).setFontWeight("bold");
    if (filas.length) sh.getRange(2, 1, filas.length, MAESTRO_HEADERS.length).setValues(filas);
    sh.setFrozenRows(1);
  }
  return filas;
}

// Menu "Revisar Maestro": acomoda las columnas, pone las listas para elegir
// (categoria, familia, unidad, proveedores), pinta de amarillo lo que no
// tiene proveedor y arma la hoja "Faltan en el Maestro" con los productos
// de los catalogos que no estan. Ya no agrega nada solo: el Maestro lo
// manejan Ignacio y Noel (decision de diciembre 2026).
// Productos con el mismo nombre en varios renglones (pasaba para poner otro
// proveedor): se juntan en uno, con todos sus proveedores (hasta 3). Lo
// vacio del primero se completa con lo de los otros. Pregunta antes.
function juntarRepetidosMaestro_(sh, filas) {
  const donde = {}, juntas = [], repetidos = [];
  filas.forEach(function (r) {
    const k = norm_(r[0]);
    if (!(k in donde)) { donde[k] = juntas.length; juntas.push(r.slice()); return; }
    const u = juntas[donde[k]];
    if (repetidos.indexOf(u[0]) < 0) repetidos.push(u[0]);
    for (let c = 1; c < 4; c++) if (!u[c] && r[c]) u[c] = r[c];
    // Bares: si uno de los dos es para todos (vacio), queda para todos.
    const bu = String(u[COL_BARES_MAESTRO] || "").trim(), br = String(r[COL_BARES_MAESTRO] || "").trim();
    if (!bu || !br) u[COL_BARES_MAESTRO] = "";
    else {
      const l = bu.split(/\s*,\s*/);
      br.split(/\s*,\s*/).forEach(function (b) { if (b && !l.some(function (x) { return mismoBar_(x, b); })) l.push(b); });
      u[COL_BARES_MAESTRO] = l.join(", ");
    }
    const provs = u.slice(4, 4 + MAESTRO_PROVS).filter(String);
    r.slice(4, 4 + MAESTRO_PROVS).forEach(function (p) { if (p && !provs.some(function (x) { return norm_(x) === norm_(p); })) provs.push(p); });
    for (let i = 0; i < MAESTRO_PROVS; i++) u[4 + i] = provs[i] || "";
    if (provs.length > MAESTRO_PROVS) u.sobran = (u.sobran || []).concat(provs.slice(MAESTRO_PROVS));
  });
  if (!repetidos.length) return filas;
  const ui = SpreadsheetApp.getUi();
  const sobran = juntas.filter(function (u) { return u.sobran; });
  const r = ui.alert("Productos repetidos en el Maestro",
    repetidos.length + (repetidos.length === 1 ? " producto está" : " productos están") + " en más de un renglón:\n\n" +
    repetidos.slice(0, 30).join("\n") + (repetidos.length > 30 ? "\n…y " + (repetidos.length - 30) + " más" : "") +
    "\n\n¿Los junto en un solo renglón cada uno, con todos sus proveedores (Proveedor 1, 2 y 3)? Los renglones de más se borran." +
    (sobran.length ? "\n\nOjo: " + sobran.map(function (u) { return u[0] + " (queda afuera: " + u.sobran.join(", ") + ")"; }).join("; ") +
      ". Solo entran 3 proveedores." : ""),
    ui.ButtonSet.YES_NO);
  if (r !== ui.Button.YES) return filas;
  const salida = juntas.map(function (u) { return u.slice(0, MAESTRO_HEADERS.length); });
  const ultima = sh.getLastRow();
  sh.getRange(2, 1, salida.length, MAESTRO_HEADERS.length).setValues(salida);
  if (ultima > salida.length + 1) sh.getRange(salida.length + 2, 1, ultima - salida.length - 1, MAESTRO_HEADERS.length).clearContent();
  return salida;
}

function armarMaestro() {
  const sh = central_().getSheetByName(SHEET_MAESTRO) || hojaCentral_(SHEET_MAESTRO, MAESTRO_HEADERS);
  const filas = juntarRepetidosMaestro_(sh, acomodarMaestro_(sh));
  const enMaestro = {};
  filas.forEach(function (r) { enMaestro[norm_(r[0])] = true; });
  const faltan = [], vistos = {};
  leerBares_().forEach(function (b) {
    try { SS = SpreadsheetApp.openById(b.id); } catch (e) { return; }
    CATALOGO_ = null;
    readCatalogo_().forEach(function (p) {
      const k = norm_(p.nombre);
      if (enMaestro[k] || vistos[k]) return;
      vistos[k] = true;
      faltan.push([b.nombre, p.nombre, p.categoria, p.familia, p.unidad]);
    });
  });
  SS = null; CATALOGO_ = null;
  const hf = central_().getSheetByName(SHEET_FALTAN) || central_().insertSheet(SHEET_FALTAN);
  hf.clearContents();
  const out = [["Bar", "Producto", "Categoría", "Familia", "Unidad"]].concat(faltan.length ? faltan : [["No falta ninguno: todos los productos de los catálogos están en el Maestro.", "", "", "", ""]]);
  lugar_(hf, out.length, 5);
  hf.getRange(1, 1, out.length, 5).setValues(out);
  hf.getRange(1, 1, 1, 5).setFontWeight("bold");
  hf.setFrozenRows(1);
  // Listas para elegir (se puede escribir otra cosa igual).
  const n = Math.max(sh.getMaxRows() - 1, 1);
  const lista = function (cols) {
    const o = {};
    filas.forEach(function (r) { cols.forEach(function (c) { if (r[c]) o[r[c]] = true; }); });
    return Object.keys(o).sort(function (a, b) { return a.localeCompare(b); }).slice(0, 500);
  };
  const valid = function (col, l, cuantas) {
    if (l.length) sh.getRange(2, col, n, cuantas || 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(l, true).setAllowInvalid(true).build());
  };
  valid(2, ["Barra", "Cocina", "Limpieza", "Descartables"]);
  valid(3, lista([2]));
  valid(4, lista([3]));
  valid(5, lista([4, 5, 6]), MAESTRO_PROVS);
  sh.setConditionalFormatRules([SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied('=AND($A2<>"",$E2="")').setBackground("#FFF2CC")
    .setRanges([sh.getRange(2, 1, n, MAESTRO_HEADERS.length)]).build()]);
  MAESTRO_ = null;
  nuevaVersionPrecios_();
  const sinProv = filas.filter(function (r) { return r[0] && !r[4]; }).length;
  SpreadsheetApp.getUi().alert("Listo.\n\n" + filas.length + " productos en el Maestro; " + sinProv + " sin proveedor (en amarillo).\n" +
    (faltan.length ? faltan.length + " productos de los catálogos no están en el Maestro: los ves en la hoja «" + SHEET_FALTAN +
      "». Si alguno hay que pedirlo, copialo al Maestro." : "Todos los productos de los catálogos están en el Maestro."));
}

// Desde la app (encargados y administradores): agregar un proveedor a un
// producto del Maestro, en el primer lugar libre (Proveedor 1, 2 o 3).
function agregarProveedorMaestro_(producto, proveedor) {
  const sh = central_().getSheetByName(SHEET_MAESTRO);
  if (!sh || !producto || !proveedor) return { ok: true };
  acomodarMaestro_(sh);
  const data = sh.getDataRange().getValues();
  const k = norm_(producto);
  for (let i = 1; i < data.length; i++) {
    if (norm_(data[i][0]) !== k) continue;
    const provs = data[i].slice(4, 4 + MAESTRO_PROVS).map(function (v) { return String(v || "").trim(); });
    if (provs.some(function (v) { return norm_(v) === norm_(proveedor); })) return { ok: true };
    const libre = provs.indexOf("");
    if (libre < 0) return { ok: false, error: "ya tiene " + MAESTRO_PROVS + " proveedores", descartar: true };
    sh.getRange(i + 1, 5 + libre).setValue(proveedor);
    MAESTRO_ = null;
    nuevaVersionPrecios_();
    return { ok: true };
  }
  // El producto ya no esta en el Maestro: no se hace nada.
  return { ok: true };
}

function recalcularPrecios() {
  const n = reconstruirPrecios_();
  SpreadsheetApp.getUi().alert("Listo: " + n + " precios en la hoja «Precios».");
}

// { nombre en compras (normalizado): [productos del stock] } ("No es stock"
// si alguno lo dice). Se lee una sola vez por pedido de la app.
let EQUIV_ = null;
function leerEquivalencias_() {
  if (EQUIV_) return EQUIV_;
  const out = EQUIV_ = {};
  filasCentral_(SHEET_EQUIV).forEach(function (r) {
    const k = norm_(r[0]), v = String(r[1] || "").trim();
    if (!k || !v) return;
    if (norm_(v) === norm_(NO_ES_STOCK)) { out[k] = NO_ES_STOCK; return; }
    if (out[k] === NO_ES_STOCK) return;
    (out[k] = out[k] || []).push(v);
  });
  return out;
}

// "750 cc" → 0.75 (litros); "5 kg" → 5 (kilos).
function medidaContenido_(cont) {
  const m = String(cont || "").trim().toLowerCase().replace(",", ".").match(/^(\d+(?:\.\d+)?)\s*([a-z]*)/);
  if (!m) return null;
  const n = Number(m[1]), u = m[2];
  if (!(n > 0)) return null;
  if (["cc", "ml", "cm"].indexOf(u) >= 0) return { v: n / 1000, u: "l" };
  if (["l", "lt", "lts", "litro", "litros"].indexOf(u) >= 0) return { v: n, u: "l" };
  if (["g", "gr", "grs", "gramo", "gramos"].indexOf(u) >= 0) return { v: n / 1000, u: "kg" };
  if (["kg", "kgs", "kilo", "kilos"].indexOf(u) >= 0) return { v: n, u: "kg" };
  if (!u) return n >= 50 ? { v: n / 1000, u: "l" } : { v: n, u: "l" };
  return null;
}

// Si la compra es por litro (o kilo) y el producto se cuenta en botellas
// (o unidades), el precio de cada una es precio por litro × lo que trae.
function precioPorUnidad_(p, prod) {
  const med = norm_(p.medida);
  const porLitro = /^lit/.test(med), porKilo = /^kilo/.test(med);
  if (!porLitro && !porKilo) return p.precio;
  if (/litro|kilo|gramo/i.test(prod.unidad || "")) return p.precio;
  const c = medidaContenido_(prod.contenido);
  if (!c || (porLitro && c.u !== "l") || (porKilo && c.u !== "kg")) return p.precio;
  return Math.round(p.precio * c.v * 100) / 100;
}

// Proveedores de bebida (hoja de la central; si no esta, los de siempre).
let PROV_BEBIDA_ = null;
function proveedoresDeBebida_() {
  if (PROV_BEBIDA_) return PROV_BEBIDA_;
  const sh = central_().getSheetByName(SHEET_PROV_BEBIDA);
  const l = sh ? sh.getDataRange().getValues().slice(1).map(function (r) { return norm_(r[0]); }).filter(String) : [];
  return PROV_BEBIDA_ = l.length || sh ? l : PROV_BEBIDA_INICIALES.map(norm_);
}
function hojaProvBebida_() {
  const nueva = !central_().getSheetByName(SHEET_PROV_BEBIDA);
  const sh = hojaCentral_(SHEET_PROV_BEBIDA, PROV_BEBIDA_HEADERS);
  if (nueva) sh.getRange(2, 1, PROV_BEBIDA_INICIALES.length, 1).setValues(PROV_BEBIDA_INICIALES.map(function (v) { return [v]; }));
  return sh;
}
function esDeBebida_(p, provBebida) {
  if (p.familia) return true; // Archie y Hugo: ya viene solo lo de barra.
  const v = norm_(p.proveedor);
  return provBebida.some(function (x) { return v.indexOf(x) >= 0; });
}
function unidadDeMedida_(m) {
  const t = norm_(m);
  return /^lit/.test(t) ? "Litros" : /^kilo/.test(t) ? "Kilos" : /^unid/.test(t) ? "Unidades" : String(m || "");
}

// Para cada producto de Barra del catalogo del bar: el costo de la ultima
// compra, sus proveedores (el mas reciente primero) y el ultimo costo de
// cada uno. Se busca por codigo (en las hojas de compras donde figura ese
// bar: los codigos son de ese Cuccina) y si no, por nombre o por
// Equivalencias. Ademas, para los pedidos: las bebidas que compro el bar y
// no estan en su catalogo ("extras").
function calcularPreciosBar_(barNombre, catalogo, sinMaestro) {
  const maestro = sinMaestro ? null : leerMaestro_();
  const eq = leerEquivalencias_();
  const nb = norm_(barNombre);
  const porNom = {}, porCod = {}, suyas = {};
  const precios = leerPrecios_();
  precios.forEach(function (p) { if (p.bares.indexOf(nb) >= 0 || mismoBar_(p.origen, nb)) suyas[norm_(p.origen)] = true; });
  precios.forEach(function (p, i) {
    p.i = i;
    if (p.codigo && suyas[norm_(p.origen)]) (porCod[p.codigo] = porCod[p.codigo] || []).push(p);
    const k = norm_(p.nombre);
    if (eq[k] === NO_ES_STOCK) return;
    const keys = [k];
    (eq[k] || []).forEach(function (v) { if (keys.indexOf(norm_(v)) < 0) keys.push(norm_(v)); });
    keys.forEach(function (x) { (porNom[x] = porNom[x] || []).push(p); });
  });
  const out = {}, usados = {};
  catalogo.forEach(function (prod) {
    let hits = ((prod.codigo && porCod[prod.codigo]) || porNom[norm_(prod.nombre)] || []).slice()
      .sort(function (a, b) { return b.fecha - a.fecha; });
    hits.forEach(function (h) { usados[h.i] = true; });
    // El proveedor de la hoja Maestro manda (uno solo por producto).
    const pm = maestro ? proveedoresMaestro_(maestro, prod.nombre) : [];
    if (pm.length) { out[prod.nombre] = { costo: null, proveedores: pm, porProveedor: {} }; return; }
    // De las compras se toman solo bebidas: lo de Cocina no lleva precio.
    if (prod.categoria !== "Barra") { out[prod.nombre] = { costo: null, proveedores: [], porProveedor: {} }; return; }
    // Si hay compras con proveedor, no se mezclan las que no lo traen.
    if (hits.some(function (h) { return h.proveedor && h.proveedor !== "Sin proveedor"; })) {
      hits = hits.filter(function (h) { return h.proveedor && h.proveedor !== "Sin proveedor"; });
    }
    const porProveedor = {}, provs = [];
    hits.forEach(function (h) {
      const v = h.proveedor || "Sin proveedor";
      if (provs.indexOf(v) < 0) { provs.push(v); porProveedor[v] = precioPorUnidad_(h, prod); }
    });
    // Un solo proveedor por producto (decision de noviembre 2026): el de la
    // ultima compra.
    out[prod.nombre] = { costo: provs.length ? porProveedor[provs[0]] : null, proveedores: provs.slice(0, 1), porProveedor: porProveedor };
  });
  // Extras: lo que compro este bar, es bebida y no esta en el catalogo.
  const provBebida = proveedoresDeBebida_();
  const cuentaVinos = catalogo.some(function (p) { return /vino/i.test(norm_(p.familia)); });
  const enCatalogo = {};
  catalogo.forEach(function (p) { enCatalogo[norm_(p.nombre)] = true; });
  const grupos = {};
  precios.forEach(function (p) {
    if (usados[p.i]) return;
    if (!(p.bares.indexOf(nb) >= 0 || mismoBar_(p.origen, nb))) return;
    const k = norm_(p.nombre);
    if (enCatalogo[k] || eq[k] === NO_ES_STOCK || NO_ES_PRODUCTO_.test(k)) return;
    if (!p.proveedor || p.proveedor === "Sin proveedor" || !esDeBebida_(p, provBebida)) return;
    if (!cuentaVinos && esVino_(p)) return;
    (grupos[k] = grupos[k] || []).push(p);
  });
  const extras = Object.keys(grupos).map(function (k) {
    const l = grupos[k].sort(function (a, b) { return b.fecha - a.fecha; });
    // Si se compra por litro y el nombre dice la medida ("1000cc"), se pide
    // por botella: precio por litro × lo que trae.
    const m = String(l[0].nombre).match(/(\d+(?:[.,]\d+)?)\s*(cc|ml|lts?|l)\b/i);
    const prod = m && /^lit/.test(norm_(l[0].medida)) ? { unidad: "Botellas", contenido: m[1].replace(",", ".") + " " + m[2].toLowerCase().replace(/^lts?$/, "l") } : null;
    const porProveedor = {}, provs = [];
    l.forEach(function (h) { if (provs.indexOf(h.proveedor) < 0) { provs.push(h.proveedor); porProveedor[h.proveedor] = prod ? precioPorUnidad_(h, prod) : h.precio; } });
    const pm = maestro && proveedoresMaestro_(maestro, l[0].nombre)[0];
    return { nombre: l[0].nombre, codigo: l[0].codigo || "", unidad: prod ? prod.unidad : unidadDeMedida_(l[0].medida), contenido: prod ? prod.contenido : "",
      costo: porProveedor[provs[0]], proveedores: [pm || provs[0]], porProveedor: porProveedor };
  }).sort(function (a, b) { return a.nombre.localeCompare(b.nombre); });
  return { precios: out, extras: extras };
}
function preciosDelCatalogo_(barNombre, catalogo) { return calcularPreciosBar_(barNombre, catalogo).precios; }

// Precios y "nuevos en las compras" de un bar, guardados en la memoria
// rapida. Se vuelven a calcular si cambia el catalogo, las compras o las
// Equivalencias.
function preciosDelBar_(bar, catalogo, conNuevos) {
  const huella = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5,
    JSON.stringify(catalogo.map(function (p) { return [p.nombre, p.codigo, p.unidad, p.contenido, p.familia]; })), Utilities.Charset.UTF_8));
  const k = "pr3|" + versionPrecios_() + "|" + huella + "|" + norm_(bar.nombre).slice(0, 60);
  let v = cacheGet_(k);
  if (!v || !v.precios || !Array.isArray(v.extras) || (conNuevos && !Array.isArray(v.nuevos))) {
    const c = calcularPreciosBar_(bar.nombre, catalogo);
    v = { precios: c.precios, extras: c.extras, nuevos: conNuevos ? comprasNuevas_(bar.nombre, catalogo) : null };
    cachePut_(k, v, CACHE_PRECIOS_SEG);
  }
  return v;
}

// Vinos: en Cuccina se compran por unidad (las bebidas de corte, por litro)
// y vienen de bodegas o distribuidoras de vino, o tienen la cepa en el
// nombre.
const CEPAS_ = /malbec|cabernet|cab\.? ?(franc|sauv)|merlot|pinot|chardonnay|torront|syrah|bonarda|sauvignon|semillon|garnacha|tannat|sangiovese|criolla|blend|claret|moscatel|gewurz|zinfandel|botrytis|\brose\b|rosado|tinto|blanco|brut|espumante|champa|naranjo|\bvino/i;
const PROV_VINO_ = /vino|wine|vitis|cinco rios|vocacion|casta 1994|rocamadre|finca suarez|gredal|bodega/i;
function esVino_(p) {
  return /^unid/i.test(norm_(p.medida)) && (CEPAS_.test(norm_(p.nombre)) || PROV_VINO_.test(norm_(p.proveedor)));
}

// Lo de barra que aparece en las compras de este bar y no esta en su
// catalogo ni en Equivalencias: para que el administrador diga que es.
// Si el bar no cuenta vinos (no tiene ninguna familia de vinos en el
// catalogo, como Hugo), los vinos no aparecen.
function comprasNuevas_(barNombre, catalogo) {
  const eq = leerEquivalencias_();
  const nb = norm_(barNombre);
  const enCatalogo = {}, codigos = {};
  catalogo.forEach(function (p) { enCatalogo[norm_(p.nombre)] = true; if (p.codigo) codigos[p.codigo] = true; });
  const cuentaVinos = catalogo.some(function (p) { return /vino/i.test(norm_(p.familia)); });
  const ult = {};
  leerPrecios_().forEach(function (p) {
    const delBar = mismoBar_(p.origen, nb) || p.bares.indexOf(nb) >= 0;
    if (!delBar) return;
    // Solo bebidas: en los reportes con Familia, la de barra.
    if (p.familia ? !/barra/i.test(p.familia) : !mismoBar_(p.origen, nb)) return;
    if (!cuentaVinos && esVino_(p)) return;
    const k = norm_(p.nombre);
    if (enCatalogo[k] || eq[k] || (p.codigo && codigos[p.codigo])) return;
    if (!ult[k] || p.fecha >= ult[k].fecha) ult[k] = p;
  });
  return Object.keys(ult).map(function (k) { return { nombre: ult[k].nombre, proveedor: ult[k].proveedor, costo: ult[k].precio }; })
    .sort(function (a, b) { return a.nombre.localeCompare(b.nombre); });
}

// Para dar los permisos que pide el codigo (se corre a mano desde el
// editor, una vez, despues de pegar una version nueva).
function autorizar() {
  central_().getName();
  CacheService.getScriptCache().get("pb");
  return "Listo";
}

// Menu en la planilla central.
function onOpen() {
  hojaCentral_(SHEET_BARES, BARES_HEADERS);
  hojaCentral_(SHEET_PERSONAS, PERSONAS_HEADERS);
  hojaCentral_(SHEET_EQUIV, EQUIV_HEADERS);
  hojaProvBebida_();
  // Al abrir solo se crea si falta: acomodarla (abre las planillas de los
  // bares) lo hace la primera carga de un pedido.
  if (!central_().getSheetByName(SHEET_PEDIDOS)) hojaPedidosCentral_();
  if (!central_().getSheetByName(SHEET_RESUMEN_PED)) resumirPedidos_();
  SpreadsheetApp.getUi().createMenu("Stock bares")
    .addItem("Armar links de instalación", "armarLinks")
    .addItem("Revisar Maestro (listas y faltantes)", "armarMaestro")
    .addItem("Agregar productos desde Excel de Cuccina", "importarProductosVentana")
    .addItem("Armar mensaje de pedido", "armarMensajePedido")
    .addItem("Cambiar la dirección del código", "cambiarDireccion")
    .addToUi();
}

// ------------------------------------------------------------
// Cargar compras: se elige el Excel de Cuccina y a que hoja "Compras ..."
// va. Lo nuevo se agrega abajo sin repetir renglones (asi no se pierden
// los precios de lo que este mes no se compro); vale siempre lo mas nuevo.
// ------------------------------------------------------------
function cargarComprasVentana() {
  const destinos = hojasCompras_().map(function (sh) { return sh.getName().replace(/^compras\s*/i, ""); }).filter(String);
  ["Archi", "Hugo", "Felicidad e Industrias"].forEach(function (d) {
    if (!destinos.some(function (x) { return norm_(x) === norm_(d) || mismoBar_(x, d); })) destinos.push(d);
  });
  // Los que no son un bar (Felicidad e Industrias) comparten un reporte que
  // no trae proveedor: piden tambien el reporte desglosado por proveedor.
  const bares = leerBares_();
  const lista = destinos.map(function (d) {
    // Archie y Hugo tienen su propio reporte (trae proveedor): un solo Excel.
    return { nombre: d, compartido: !/^(archie?|hugo)$/i.test(norm_(d)) && !bares.some(function (b) { return mismoBar_(b.nombre, d); }) };
  });
  const html = HtmlService.createHtmlOutput(VENTANA_COMPRAS.replace("__DESTINOS__", JSON.stringify(lista)))
    .setWidth(480).setHeight(580);
  SpreadsheetApp.getUi().showModalDialog(html, "Cargar compras");
}

// Recibe los renglones de los Excel (con la fila de titulos) y los pasa a
// la hoja "Compras <destino>" y, si viene el reporte por proveedor, a la
// hoja "Proveedores <destino>". Despues rearma la hoja Precios.
function cargarCompras(destino, filas, reemplazar, filasProv) {
  destino = String(destino || "").trim();
  if (!destino) throw new Error("Elegí a qué bar van las compras.");
  const hayCompras = Array.isArray(filas) && filas.length > 0, hayProv = Array.isArray(filasProv) && filasProv.length > 0;
  if (!hayCompras && !hayProv) throw new Error("Elegí el Excel de las compras.");
  const bares = leerBares_().map(function (b) { return b.nombre; });
  const compras = hayCompras ? prepararReporte_(filas) : null;
  const prov = hayProv ? prepararReporte_(filasProv) : null;
  // Que no esten al reves: el de compras trae las fechas (de ahi sale el
  // precio); el otro, los proveedores.
  if (compras) {
    const t = tipoReporte_(compras, bares);
    if (!t.fechas && t.proveedores) {
      throw new Error("Ese Excel parece el reporte por proveedor (no trae fechas). Arriba va el reporte por bar, el que trae las fechas" +
        (prov ? ", y abajo el de proveedores." : "."));
    }
  }
  if (prov && !tipoReporte_(prov, bares).proveedores) {
    throw new Error("El segundo Excel no trae proveedores. Abajo va el reporte desglosado por proveedor.");
  }
  // Solo bebidas: lo que no es bebida no se guarda en la planilla.
  const filtro = filtroBebidas_(destino, compras, prov, reemplazar);
  const fuera = (compras ? filtro(compras) : 0) + (prov ? filtro(prov) : 0);
  const r = compras ? pegarReporte_("Compras " + destino, compras, reemplazar) : { hoja: "Compras " + destino, agregados: 0, repetidos: 0 };
  r.proveedores = prov ? pegarReporte_("Proveedores " + destino, prov, reemplazar) : null;
  r.fuera = fuera;
  r.precios = reconstruirPrecios_();
  return r;
}

// Devuelve una funcion que saca de un reporte (ya preparado) los renglones
// que no son bebida y dice cuantos saco. Con Familia (Archie, Hugo): solo lo
// de barra. Sin Familia (Felicidad e Industrias): lo que esta en el
// catalogo de algun bar (por codigo o nombre) o se le compra a un proveedor
// de la hoja "Proveedores de bebida" (segun el reporte por proveedor).
function filtroBebidas_(destino, compras, prov, reemplazar) {
  const bares = {};
  leerBares_().forEach(function (b) { bares[norm_(b.nombre)] = b.nombre; });
  let provPorCodigo = null, catalogo = null;
  const sinPrefijo = function (v) { return String(v || "").trim().replace(/\s*\(\d+\)\s*$/, ""); };
  const preparar = function () {
    if (provPorCodigo) return;
    provPorCodigo = {};
    if (!reemplazar || !prov) {
      const viejo = proveedoresPorCodigo_(destino, Object.keys(bares).map(function (k) { return bares[k]; })) || {};
      Object.keys(viejo).forEach(function (k) { provPorCodigo[k] = viejo[k].slice(); });
    }
    if (prov) {
      const c = columnasCompras_(prov[0]);
      const roles = rolesGrupos_(prov, 0, c, bares);
      const jp = c.prov >= 0 ? c.prov : c.grupos[roles.indexOf("prov")];
      if (jp !== undefined && c.cod >= 0) prov.slice(1).forEach(function (r) {
        const k = String(r[c.cod]).trim(), v = sinPrefijo(r[jp]);
        if (k && v) (provPorCodigo[k] = provPorCodigo[k] || []).push(v);
      });
    }
    // Codigos y nombres de los catalogos de todos los bares.
    catalogo = { codigos: {}, nombres: {} };
    const eq = leerEquivalencias_();
    // Los codigos son de cada Cuccina: no se mezclan los de los bares que
    // tienen su propio reporte (Archi, Hugo) con los de este.
    const propios = hojasCompras_().map(function (h) { return h.getName().replace(/^compras\s*/i, ""); })
      .filter(function (n) { return !mismoBar_(n, destino) && norm_(n) !== norm_(destino); }).concat(["Archi", "Hugo"]);
    leerBares_().forEach(function (b) {
      const otroCuccina = propios.some(function (n) { return mismoBar_(n, b.nombre); });
      try {
        const sh = SpreadsheetApp.openById(b.id).getSheetByName(SHEET_CATALOGO);
        if (!sh) return;
        // Solo los productos de Barra (lo de Cocina de un catalogo no cuenta).
        sh.getDataRange().getValues().slice(1).forEach(function (r) {
          if (cat_(String(r[1] || "").trim()) !== "Barra") return;
          if (String(r[0]).trim()) catalogo.nombres[norm_(r[0])] = true;
          if (!otroCuccina && String(r[6] === undefined ? "" : r[6]).trim()) catalogo.codigos[String(r[6]).trim()] = true;
        });
      } catch (e) {}
    });
    Object.keys(eq).forEach(function (k) {
      if (eq[k] !== NO_ES_STOCK && eq[k].some(function (v) { return catalogo.nombres[norm_(v)]; })) catalogo.nombres[k] = true;
    });
  };
  const provBebida = proveedoresDeBebida_();
  return function (datos) {
    const c = columnasCompras_(datos[0]);
    let fuera = 0;
    const quedan = [datos[0]].concat(datos.slice(1).filter(function (r) {
      let si;
      const nombre = c.nom >= 0 ? String(r[c.nom]).trim() : "";
      if (!nombre) return true;
      if (c.familia >= 0) si = /barra/i.test(norm_(r[c.familia]));
      else {
        preparar();
        const k = c.cod >= 0 ? String(r[c.cod]).trim() : "";
        const provs = (k && provPorCodigo[k]) || [];
        si = !NO_ES_PRODUCTO_.test(nombre) && (!!(k && catalogo.codigos[k]) || !!catalogo.nombres[norm_(nombre)] ||
          provs.some(function (v) { const x = norm_(v); return provBebida.some(function (b) { return x.indexOf(b) >= 0; }); }));
      }
      if (!si) fuera++;
      return si;
    }));
    datos.length = 0;
    quedan.forEach(function (r) { datos.push(r); });
    return fuera;
  };
}

// Deja los renglones de un Excel parejos y saca lo que haya arriba de la
// fila de titulos (el reporte de Felicidad e Industrias trae dos renglones
// de titulo).
function prepararReporte_(filas) {
  if (filas.length < 2) throw new Error("El Excel no tiene renglones.");
  const ancho = Math.max.apply(null, filas.map(function (r) { return r.length; }));
  const datos = filas.map(function (r) {
    const fila = [];
    for (let j = 0; j < ancho; j++) {
      let v = r[j] === undefined || r[j] === null ? "" : r[j];
      if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
        const p = v.split("-");
        v = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
      }
      fila.push(v);
    }
    return fila;
  });
  let fila0 = -1;
  for (let i = 0; i < Math.min(datos.length, 15); i++) if (columnasCompras_(datos[i])) { fila0 = i; break; }
  if (fila0 < 0) {
    throw new Error("No encuentro la columna Descripción (o Denominación) en los títulos de esa hoja. ¿Es el reporte de compras?");
  }
  datos.splice(0, fila0);
  return datos;
}

// Que trae un reporte: fechas, proveedores.
function tipoReporte_(datos, nombresBares) {
  const bares = {};
  nombresBares.forEach(function (b) { bares[norm_(b)] = b; });
  const c = columnasCompras_(datos[0]);
  const roles = rolesGrupos_(datos, 0, c, bares);
  return { fechas: c.fecha >= 0 || roles.indexOf("fecha") >= 0, proveedores: c.prov >= 0 || roles.indexOf("prov") >= 0 };
}

// Pasa el reporte a esa hoja de la planilla central: lo agrega abajo sin
// repetir renglones (o borra lo que habia, si se pide).
function pegarReporte_(nombre, datos, reemplazar) {
  const ancho = datos[0].length;
  let sh = central_().getSheets().filter(function (h) { return norm_(h.getName()) === norm_(nombre); })[0];
  if (!sh) sh = central_().insertSheet(nombre);
  const clave = function (r) {
    return r.map(function (v) { return isDate_(v) ? Utilities.formatDate(v, Session.getScriptTimeZone(), "yyyy-MM-dd") : String(v).trim(); }).join("|");
  };
  let agregar = datos, repetidos = 0, desde = 1;
  if (reemplazar) {
    sh.clear();
  } else {
    const hay = sh.getDataRange().getValues();
    desde = hay.length === 1 && hay[0].every(function (v) { return v === ""; }) ? 1 : hay.length + 1;
    if (desde > 1) {
      const ya = {};
      hay.forEach(function (r) { ya[clave(r.slice(0, ancho))] = true; });
      agregar = datos.slice(1).filter(function (r) {
        const k = clave(r);
        if (ya[k]) { repetidos++; return false; }
        ya[k] = true;
        return true;
      });
      // Lo nuevo va siempre con sus titulos arriba: aunque sean iguales a
      // los de antes, cada reporte se lee aparte (en uno la columna GRUPO2
      // puede traer fechas y en otro, bares o proveedores).
      if (agregar.length) agregar.unshift(datos[0]);
    }
  }
  if (agregar.length) {
    lugar_(sh, desde + agregar.length - 1, ancho);
    sh.getRange(desde, 1, agregar.length, ancho).setValues(agregar);
  }
  if (desde === 1) sh.setFrozenRows(1);
  const nuevos = agregar.length ? agregar.length - 1 : 0;
  return { hoja: sh.getName(), agregados: nuevos, repetidos: repetidos };
}

// Google no deja escribir fuera de los renglones y columnas que tiene la
// hoja: si hace falta, se agregan.
function lugar_(sh, filas, columnas) {
  const mr = sh.getMaxRows();
  if (mr < filas) sh.insertRowsAfter(mr, filas - mr);
  if (columnas) {
    const mc = sh.getMaxColumns();
    if (mc < columnas) sh.insertColumnsAfter(mc, columnas - mc);
  }
}

const VENTANA_COMPRAS = '<!DOCTYPE html><html><head><meta charset="utf-8"><base target="_top">' +
  '<script src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"></script>' +
  '<style>body{font-family:Arial,sans-serif;font-size:14px;color:#2B2024}label{display:block;font-weight:bold;margin:12px 0 4px}' +
  'label small{display:block;font-weight:normal;color:#6E6166;margin-top:2px}' +
  'select,input[type=file]{width:100%;padding:6px;font-size:14px}#msg{margin-top:12px;line-height:1.4}' +
  'button{margin-top:16px;padding:10px 18px;font-size:15px;font-weight:bold;background:#7A2E3E;color:#fff;border:0;border-radius:8px;cursor:pointer}' +
  'button:disabled{opacity:.5}.chk{font-weight:normal;margin-top:12px}.err{color:#A33A2A}.ok{color:#2F6B45}' +
  '.caja{border:1px solid #E0D8CF;border-radius:8px;padding:2px 10px 10px;margin-top:10px}' +
  '.elegido{margin-top:6px;font-size:13px;color:#6E6166}.elegido.si{color:#2F6B45;font-weight:bold}</style></head><body>' +
  '<label>¿De qué bar son las compras?</label><select id="destino"></select>' +
  '<div class="caja"><label id="l1">Excel de Cuccina</label><input type="file" id="archivo" accept=".xlsx,.xls,.csv"><div class="elegido" id="nom0">Todavía no elegiste ningún Excel.</div>' +
  '<label id="lhoja" style="display:none">Hoja del Excel</label><select id="hoja" style="display:none"></select></div>' +
  '<div class="caja" id="caja2" style="display:none"><label>2. Reporte por proveedor<small>Solo para saber a quién se le compra cada producto (el precio sale del de arriba).</small></label>' +
  '<input type="file" id="archivo2" accept=".xlsx,.xls,.csv"><div class="elegido" id="nom1">Todavía no elegiste ningún Excel.</div>' +
  '<label id="lhoja2" style="display:none">Hoja del Excel</label><select id="hoja2" style="display:none"></select></div>' +
  '<label class="chk"><input type="checkbox" id="reemplazar"> Borrar lo que había antes (si no, se agrega lo nuevo sin repetir)</label>' +
  '<button id="cargar" disabled>Cargar</button><div id="msg"></div>' +
  '<script>' +
  'var DEST=__DESTINOS__;var libros=[null,null];var d=document.getElementById("destino");' +
  'DEST.forEach(function(x){var o=document.createElement("option");o.value=o.textContent=x.nombre;d.appendChild(o);});' +
  'function compartido(){var x=DEST.filter(function(y){return y.nombre===d.value;})[0];return !!(x&&x.compartido);}' +
  'function msg(t,c){var m=document.getElementById("msg");m.className=c||"";m.textContent=t;}' +
  'function listo(){document.getElementById("cargar").disabled=!(libros[0]||(compartido()&&libros[1]));' +
  '[0,1].forEach(function(n){var e=document.getElementById("nom"+n);e.className=libros[n]?"elegido si":"elegido";e.textContent=libros[n]?"✓ "+libros[n].archivo:"Todavía no elegiste ningún Excel.";});}' +
  'function verDestino(){var c=compartido();document.getElementById("caja2").style.display=c?"block":"none";' +
  'document.getElementById("l1").innerHTML=c?"1. Reporte por bar<small>El que trae las fechas: de ahí sale el precio.</small>":"Excel de Cuccina";if(!c)libros[1]=null;listo();}' +
  'd.addEventListener("change",verDestino);verDestino();' +
  'function fecha(v){function p(n){return(n<10?"0":"")+n;}return v.getFullYear()+"-"+p(v.getMonth()+1)+"-"+p(v.getDate());}' +
  'function leer(n,inp,sel,lab,pref){document.getElementById(inp).addEventListener("change",function(e){var f=e.target.files[0];if(!f)return;' +
  'if(typeof XLSX==="undefined"){msg("No se pudo cargar el lector de Excel. Revisá la conexión y volvé a abrir esta ventana.","err");return;}' +
  'msg("Leyendo el Excel…");var r=new FileReader();r.onload=function(){var libro;try{libro=XLSX.read(new Uint8Array(r.result),{type:"array",cellDates:true});}' +
  'catch(err){msg("No pude leer ese archivo: "+err.message,"err");return;}' +
  'var h=document.getElementById(sel);h.innerHTML="";var elegida=libro.SheetNames[0];' +
  'libro.SheetNames.forEach(function(x){var o=document.createElement("option");o.value=o.textContent=x;h.appendChild(o);});' +
  'var dep=libro.SheetNames.filter(function(x){return pref.test(x);})[0];' +
  'if(dep)elegida=dep;h.value=elegida;var ver=libro.SheetNames.length>1;h.style.display=ver?"block":"none";document.getElementById(lab).style.display=ver?"block":"none";' +
  'libro.archivo=f.name;libros[n]=libro;listo();msg("Listo para cargar.");};r.readAsArrayBuffer(f);});}' +
  'leer(0,"archivo","hoja","lhoja",/depurad|^compras/i);leer(1,"archivo2","hoja2","lhoja2",/prove/i);' +
  'function filasDe(n,sel){var libro=libros[n];if(!libro)return null;var hoja=libro.Sheets[document.getElementById(sel).value];' +
  'return XLSX.utils.sheet_to_json(hoja,{header:1,raw:true,defval:""}).map(function(r){return r.map(function(v){return v instanceof Date?fecha(v):v;});})' +
  '.filter(function(r){return r.some(function(v){return v!=="";});});}' +
  'document.getElementById("cargar").addEventListener("click",function(){' +
  'var f1=filasDe(0,"hoja"),f2=compartido()?filasDe(1,"hoja2"):null;if(!f1&&!f2)return;' +
  'var b=this;b.disabled=true;msg("Cargando "+((f1?f1.length-1:0)+(f2?f2.length-1:0))+" renglones…");' +
  'google.script.run.withSuccessHandler(function(res){libros=[null,null];listo();document.getElementById("archivo").value="";document.getElementById("archivo2").value="";' +
  'var t="Listo: "+res.agregados+" renglones nuevos en la hoja «"+res.hoja+"»"+(res.repetidos?" ("+res.repetidos+" ya estaban y no se repitieron)":"");' +
  'if(res.proveedores)t+=" y "+res.proveedores.agregados+" en «"+res.proveedores.hoja+"»"+(res.proveedores.repetidos?" ("+res.proveedores.repetidos+" ya estaban)":"");' +
  'if(res.fuera)t+=". Quedaron afuera "+res.fuera+" renglones que no son bebida (comida, limpieza, servicios)";' +
  'msg(t+". La hoja «Precios» quedó con "+res.precios+" precios y la app ya los toma.","ok");})' +
  '.withFailureHandler(function(err){b.disabled=false;msg("No se cargó: "+err.message,"err");})' +
  '.cargarCompras(d.value,f1,document.getElementById("reemplazar").checked,f2);});' +
  '</script></body></html>';

// La direccion /exec de la implementacion activa. No se adivina (Google a
// veces devuelve la de una implementacion vieja): se pega una vez y queda
// guardada en la hoja "Ajustes" (celda B1).
const SHEET_AJUSTES = "Ajustes";
function esDireccion_(u) { return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(String(u || "").trim()); }
function hojaAjustes_() {
  const sh = hojaCentral_(SHEET_AJUSTES, null);
  if (String(sh.getRange(1, 1).getValue()) === "") sh.getRange(1, 1).setValue("Dirección del código (termina en /exec)");
  return sh;
}
function direccion_() {
  const u = String(hojaAjustes_().getRange(1, 2).getValue() || "").trim();
  return esDireccion_(u) ? u : "";
}
function pedirDireccion_() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt("Dirección del código",
    "En Apps Script: Implementar > Gestionar implementaciones > copiá la URL de la aplicación web (termina en /exec) y pegala acá.",
    ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return "";
  const u = String(r.getResponseText() || "").trim();
  if (!esDireccion_(u)) { ui.alert("Esa dirección no sirve: tiene que empezar con https://script.google.com/macros/s/ y terminar en /exec."); return ""; }
  hojaAjustes_().getRange(1, 2).setValue(u);
  return u;
}
function cambiarDireccion() {
  if (pedirDireccion_()) armarLinks();
}

// Le da una clave a quien no tiene y escribe (o corrige) el link de
// instalacion de cada uno con la direccion guardada en Ajustes.
function armarLinks() {
  const url = direccion_() || pedirDireccion_();
  if (!url) return;
  const sh = hojaCentral_(SHEET_PERSONAS, PERSONAS_HEADERS);
  const data = sh.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === "") continue;
    let clave = String(data[i][3] || "").trim();
    // Empieza con letra para que la planilla nunca la tome como numero.
    if (!clave) clave = "k" + Utilities.getUuid().replace(/-/g, "").slice(0, 19);
    sh.getRange(i + 1, 4, 1, 2).setValues([[clave, APP_URL + "#central=" + url + "&clave=" + clave]]);
  }
  cacheBorrar_(["pb"]);
}

// ------------------------------------------------------------
// Planilla de cada bar (SS)
// ------------------------------------------------------------
function getSheet_(name, headers) {
  let sh = ss_().getSheetByName(name);
  if (!sh) {
    sh = ss_().insertSheet(name);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, headers.length).setFontWeight("bold");
  }
  return sh;
}

function readRows_(name) {
  const sh = ss_().getSheetByName(name);
  if (!sh) return [];
  return sh.getDataRange().getValues().slice(1);
}

function isDate_(v) { return Object.prototype.toString.call(v) === "[object Date]"; }

function formatDate_(v) {
  if (isDate_(v)) return Utilities.formatDate(v, Session.getScriptTimeZone(), "yyyy-MM-dd");
  return String(v);
}

function formatDateTime_(v) {
  if (isDate_(v)) return Utilities.formatDate(v, Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss");
  return String(v);
}

const CAT_VIEJAS = { "Bebidas": "Barra", "Comida": "Cocina" };
function cat_(v) { const c = String(v || "Barra"); return CAT_VIEJAS[c] || c; }

function num_(v) {
  if (v === "" || v === null || v === undefined) return 0;
  const n = Number(String(v).replace(",", "."));
  return isNaN(n) ? 0 : n;
}

// Lee Conteos con o sin la columna Codigo (una hoja que todavia no se
// acomodo se lee igual).
function readConteos_() {
  const sh = ss_().getSheetByName(SHEET_CONTEOS);
  if (!sh) return [];
  const data = sh.getDataRange().getValues();
  return conteosDeFilas_(data.slice(1), norm_(data[0][5]) === "codigo");
}
function conteosDeFilas_(filas, conCodigo) {
  const o = conCodigo ? 1 : 0;
  return filas.filter(function (r) { return r[0] !== ""; }).map(function (r) {
    return {
      id: String(r[0]), fecha: formatDate_(r[1]), categoria: cat_(r[2]), grupo: String(r[3] || ""),
      producto: String(r[4]), codigo: o ? String(r[5] || "") : "", cantidad: num_(r[5 + o]), unidad: String(r[6 + o] || ""),
      persona: String(r[7 + o] || ""), nota: String(r[8 + o] || ""), cargado: formatDateTime_(r[9 + o]), carga: String(r[10 + o] || r[0])
    };
  });
}

// En una misma carga el Catalogo se lee una sola vez.
let CATALOGO_ = null;
function readCatalogo_() {
  if (CATALOGO_ && CATALOGO_.ss === ss_()) return CATALOGO_.v;
  const sh = ss_().getSheetByName(SHEET_CATALOGO);
  if (!sh) return [];
  const data = sh.getDataRange().getValues();
  completarTitulosCatalogo_(sh, data[0] || []);
  CATALOGO_ = { ss: ss_(), v: null };
  return CATALOGO_.v = data.slice(1).filter(function (r) { return String(r[0]).trim() !== ""; }).map(function (r) {
    const txt = function (v) { return String(v === undefined || v === null ? "" : v).trim(); };
    return {
      nombre: txt(r[0]),
      categoria: cat_(txt(r[1])),
      grupo: /^top\s*10$/i.test(txt(r[2])) ? "Top 10" : "Resto",
      unidad: txt(r[3]),
      familia: txt(r[4]),
      contenido: txt(r[5]),
      // Columna 7 (opcional): el codigo de Cuccina, para buscar el precio.
      codigo: txt(r[6])
    };
  });
}

// Agrega los titulos que falten en Catalogo (sin tocar ningun dato ni
// los titulos que ya estan escritos). fila = la primera fila, ya leida.
function completarTitulosCatalogo_(sh, fila) {
  const n = CATALOGO_HEADERS.length;
  const faltan = [];
  for (let i = 0; i < n; i++) if (String(fila[i] === undefined || fila[i] === null ? "" : fila[i]).trim() === "") faltan.push(i);
  if (!faltan.length) return;
  lugar_(sh, 1, n);
  faltan.forEach(function (i) { sh.getRange(1, i + 1).setValue(CATALOGO_HEADERS[i]).setFontWeight("bold"); });
}
function ensureCatalogoHeaders_() {
  const sh = ss_().getSheetByName(SHEET_CATALOGO);
  if (!sh) return;
  completarTitulosCatalogo_(sh, sh.getDataRange().getValues()[0] || []);
}

function readCierres_() {
  return readRows_(SHEET_CIERRES).filter(function (r) { return r[0] !== ""; }).map(function (r) {
    return { fecha: formatDate_(r[0]), persona: String(r[1] || ""), cuando: formatDateTime_(r[2]) };
  });
}

function fechasCerradas_(cierres) {
  const out = {};
  (cierres || readCierres_()).forEach(function (c) { out[c.fecha] = true; });
  return out;
}

// ------------------------------------------------------------
// Pedidos: todos van a la hoja "Pedidos" de la planilla central, un renglon
// por producto, con una columna Estado (En espera / Recibido / Cancelado)
// que pinta el renglon de amarillo, verde o rojo. Tiene filtro puesto.
// ------------------------------------------------------------
// Desde noviembre 2026 lleva el Codigo (de Cuccina) al lado del Producto.
const PEDIDOS_CENTRAL_HEADERS = ["Fecha", "Bar", "Pedido", "Categoría", "Proveedor", "Producto", "Código", "Cantidad",
  "Unidad", "Precio", "Subtotal", "Persona", "Nota", "Cargado", "Estado", "ID"];
const ESTADOS = ["En espera", "Recibido", "Cancelado"];
const COL_ESTADO = 15, COL_ID = 16, COL_PERSONA = 12;

// Columnas de la hoja Pedidos (contando desde 0), con o sin el Codigo: asi
// una hoja que todavia no se acomodo se lee bien.
function colsPedidos_(titulos) {
  const o = norm_(titulos && titulos[6]) === "codigo" ? 1 : 0;
  return { codigo: o ? 6 : -1, cant: 6 + o, unidad: 7 + o, precio: 8 + o, subtotal: 9 + o, persona: 10 + o, nota: 11 + o,
    cargado: 12 + o, estado: 13 + o, id: 14 + o };
}

function reglasPedidos_(sh) {
  const todo = sh.getRange(2, 1, sh.getMaxRows() - 1, PEDIDOS_CENTRAL_HEADERS.length);
  const regla = function (estado, color) {
    return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$O2="' + estado + '"')
      .setBackground(color).setRanges([todo]).build();
  };
  sh.setConditionalFormatRules([regla("Recibido", "#D9EAD3"), regla("Cancelado", "#F4CCCC"), regla("En espera", "#FFF2CC")]);
}

// La hoja de antes (sin Codigo) se acomoda una sola vez: se mete la
// columna al lado de Producto (lo de la derecha se corre, con su lista de
// Estado y su filtro) y se completa con el Codigo del Catalogo de cada bar.
// Con candado, para que dos cargas a la vez no metan dos columnas.
function acomodarPedidos_(sh) {
  if (norm_(sh.getRange(1, 7).getValue()) === "codigo") return;
  const lock = LockService.getScriptLock();
  const tenia = lock.hasLock();
  if (!tenia && !lock.tryLock(20000)) return;
  try {
    if (norm_(sh.getRange(1, 7).getValue()) === "codigo") return;
    sh.insertColumnAfter(6);
    sh.getRange(1, 7).setValue("Código").setFontWeight("bold");
    reglasPedidos_(sh);
    const n = sh.getLastRow() - 1;
    if (n > 0) {
      const datos = sh.getRange(2, 1, n, 6).getValues();
      const porBar = {};
      leerBares_().forEach(function (b) {
        try {
          const cat = SpreadsheetApp.openById(b.id).getSheetByName(SHEET_CATALOGO);
          const m = porBar[norm_(b.nombre)] = {};
          if (cat) cat.getDataRange().getValues().slice(1).forEach(function (r) {
            const cod = String(r[6] === undefined || r[6] === null ? "" : r[6]).trim();
            if (cod) m[norm_(r[0])] = cod;
          });
        } catch (err) {}
      });
      const buscar = function (bar, prod) {
        const nb = norm_(bar);
        const k = Object.keys(porBar).filter(function (x) { return x === nb || mismoBar_(x, nb); })[0];
        return (k && porBar[k][norm_(prod)]) || "";
      };
      sh.getRange(2, 7, n, 1).setValues(datos.map(function (r) { return [buscar(r[1], r[5])]; }));
    }
  } finally {
    if (!tenia) lock.releaseLock();
  }
}

function hojaPedidosCentral_() {
  const c = central_();
  let sh = c.getSheetByName(SHEET_PEDIDOS);
  if (sh) { acomodarPedidos_(sh); return sh; }
  sh = c.insertSheet(SHEET_PEDIDOS);
  const n = PEDIDOS_CENTRAL_HEADERS.length;
  sh.getRange(1, 1, 1, n).setValues([PEDIDOS_CENTRAL_HEADERS]).setFontWeight("bold");
  sh.setFrozenRows(1);
  if (sh.getMaxRows() < 3000) sh.insertRowsAfter(sh.getMaxRows(), 3000 - sh.getMaxRows());
  const filas = sh.getMaxRows() - 1;
  sh.getRange(2, COL_ESTADO, filas, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(ESTADOS, true).setAllowInvalid(false).build());
  reglasPedidos_(sh);
  sh.getRange(1, 1, sh.getMaxRows(), n).createFilter();
  return sh;
}

// Hoja "Resumen de pedidos": Noel pone Desde y Hasta (B1 y B2) y se arma
// sola, por proveedor y producto, con una columna por bar y el total (sin
// precios desde noviembre 2026). No cuenta los Cancelados. Se rearma al cambiar las
// fechas, al cambiar algo en la hoja Pedidos y con cada pedido de la app.
const SHEET_RESUMEN_PED = "Resumen de pedidos";
// B1 Desde, B2 Hasta, B3 Bar, B4 Proveedor, nota en el 5 y la tabla desde el 6.
const RESPED_FILA = 6;
const SHEET_LISTAS = "Listas (no tocar)";
function hojaResumenPedidos_() {
  const c = central_();
  let sh = c.getSheetByName(SHEET_RESUMEN_PED);
  if (sh) {
    // Hojas creadas antes de tener el calendario, el Bar o el Proveedor: se
    // agregan una vez.
    if (!sh.getRange(1, 2).getDataValidation()) calendarioResumen_(sh);
    if (norm_(sh.getRange(3, 1).getValue()) !== "bar") sh.getRange(3, 1, 1, 2).setValues([["Bar", ""]]);
    if (norm_(sh.getRange(4, 1).getValue()) !== "proveedor") ponerFiltrosResumen_(sh);
    return sh;
  }
  sh = c.insertSheet(SHEET_RESUMEN_PED);
  const hoy = new Date();
  const desde = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 7);
  sh.getRange(1, 1, 3, 2).setValues([["Desde", desde], ["Hasta", new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())], ["Bar", ""]]);
  sh.getRange(1, 2, 2, 1).setNumberFormat("dd/mm/yyyy");
  calendarioResumen_(sh);
  ponerFiltrosResumen_(sh);
  return sh;
}
// Renglon 4 "Proveedor" y la nota en el 5 (lo que habia de la tabla vieja se
// borra: la tabla se vuelve a armar enseguida, desde el renglon 6).
function ponerFiltrosResumen_(sh) {
  const ultima = Math.max(sh.getLastRow(), 4);
  sh.getRange(4, 1, ultima - 3, Math.max(sh.getMaxColumns(), 1)).clear();
  sh.getRange(4, 1, 1, 2).setValues([["Proveedor", ""]]);
  // "Todos" ya no va: vacio = todos.
  if (norm_(sh.getRange(3, 2).getValue()) === "todos") sh.getRange(3, 2).setValue("");
  sh.getRange(1, 1, 4, 1).setFontWeight("bold").setFontColor("#000000");
  sh.getRange(1, 2, 4, 1).setBackground("#FFF2CC");
  sh.getRange(5, 1).setValue("Fechas: doble clic para el calendario. Bar y Proveedor: elegí uno o varios (vacío = todos). Se arma solo. No cuenta los pedidos Cancelados.")
    .setFontColor("#6E6166");
}
// Desde y Hasta solo aceptan fechas: con doble clic en la celda se abre el calendario
function calendarioResumen_(sh) {
  sh.getRange(1, 2, 2, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireDate()
    .setAllowInvalid(false).setHelpText("Doble clic para elegir la fecha en el calendario").build());
}
// Las listas de Bar y Proveedor salen de una hoja oculta que se actualiza
// sola. La validacion de B3 y B4 se pone una sola vez y no se vuelve a tocar:
// asi no se pierde "Permitir varias selecciones", que Google no deja activar
// desde el codigo (lo activa Ignacio a mano, una vez).
function listasResumen_(sh, bares, proveedores) {
  const c = central_();
  let hl = c.getSheetByName(SHEET_LISTAS);
  if (!hl) { hl = c.insertSheet(SHEET_LISTAS); try { hl.hideSheet(); } catch (e) {} }
  // "Todos" primero en las dos listas (elegirlo = ver todos).
  const lb = [TODOS_LOS_BARES].concat(bares), lp = [TODOS_LOS_BARES].concat(proveedores);
  const n = Math.max(lb.length, lp.length);
  lugar_(hl, n + 1, 2);
  hl.getRange(1, 1, Math.max(hl.getMaxRows(), 1), 2).clearContent();
  const out = [["Bares", "Proveedores"]];
  for (let i = 0; i < n; i++) out.push([lb[i] || "", lp[i] || ""]);
  hl.getRange(1, 1, out.length, 2).setValues(out);
  const poner = function (fila, col, cuantos) {
    const celda = sh.getRange(fila, 2);
    const dv = celda.getDataValidation();
    const tipo = dv && dv.getCriteriaType ? dv.getCriteriaType() : null;
    if (tipo === SpreadsheetApp.DataValidationCriteria.VALUE_IN_RANGE) return;
    celda.setDataValidation(SpreadsheetApp.newDataValidation()
      // "Rechazar la entrada": si no, Google no deja tildar "Permitir varias
      // selecciones".
      .requireValueInRange(hl.getRange(2, col, 500, 1), true).setAllowInvalid(false).build());
  };
  poner(3, 1);
  poner(4, 2);
}
// Lo elegido en una casilla (con varias selecciones viene "A, B"). Se
// arma con la lista conocida, por si algun nombre tiene una coma adentro.
function elegidos_(valor, conocidos) {
  const partes = String(valor || "").split(",").map(function (x) { return x.trim(); }).filter(String);
  const k = {};
  conocidos.forEach(function (x) { k[norm_(x)] = x; });
  const out = [];
  for (let i = 0; i < partes.length; i++) {
    let nombre = partes[i], j = i;
    // Si juntando con las que siguen forma un nombre conocido, se juntan.
    for (let m = i + 1; m < partes.length && !k[norm_(nombre)]; m++) {
      const junto = partes.slice(i, m + 1).join(", ");
      if (k[norm_(junto)]) { nombre = junto; j = m; }
    }
    i = j;
    // Si eligio "Todos" (aunque haya otros al lado), son todos.
    if (norm_(nombre) === norm_(TODOS_LOS_BARES)) return [];
    out.push(nombre);
  }
  return out;
}
const TODOS_LOS_BARES = "Todos";
function resumirPedidos_() {
  const sh = hojaResumenPedidos_();
  // Un filtro de Google en esta hoja esconde renglones (hasta los titulos) y
  // se desarma cada vez que se rearma la tabla: se saca (se filtra con B3 y B4).
  try { const fil = sh.getFilter(); if (fil) fil.remove(); } catch (e) {}
  const ped = central_().getSheetByName(SHEET_PEDIDOS);
  const arriba = sh.getRange(1, 2, 4, 1).getValues();
  const desde = fechaMs_(arriba[0][0]), hasta = fechaMs_(arriba[1][0]);
  const todas = ped ? ped.getDataRange().getValues() : [[]];
  const C = colsPedidos_(todas[0]);
  const filas = todas.slice(1);
  const bares = leerBares_().map(function (b) { return b.nombre; });
  const provSet = {};
  filas.forEach(function (r) { const p = String(r[4] || "").trim(); if (p && String(r[5] || "").trim()) provSet[p] = true; });
  const proveedores = Object.keys(provSet).sort(function (a, b) { return a.localeCompare(b); });
  listasResumen_(sh, bares, proveedores);
  const selBares = elegidos_(arriba[2][0], bares);
  const selProvs = elegidos_(arriba[3][0], proveedores).map(norm_);
  const usados = {}, grupos = {};
  filas.forEach(function (r) {
    if (!String(r[5] || "").trim() || String(r[C.estado]) === "Cancelado") return;
    if (selBares.length && !selBares.some(function (b) { return mismoBar_(r[1], b); })) return;
    const prov = String(r[4] || "").trim() || "Sin proveedor";
    if (selProvs.length && selProvs.indexOf(norm_(prov)) < 0) return;
    const f = fechaMs_(r[0]);
    if (!f || (desde && f < desde) || (hasta && f > hasta)) return;
    const prod = String(r[5]).trim(), bar = String(r[1]).trim();
    usados[bar] = true;
    const k = prov + "\u0001" + prod;
    const g = grupos[k] = grupos[k] || { prov: prov, prod: prod, unidad: String(r[C.unidad] || ""), bares: {}, cant: 0 };
    const q = num_(r[C.cant]);
    g.bares[bar] = (g.bares[bar] || 0) + q;
    g.cant += q;
  });
  const cols = bares.filter(function (b) { return usados[b]; })
    .concat(Object.keys(usados).filter(function (b) { return bares.indexOf(b) < 0; }));
  const head = ["Proveedor", "Producto", "Unidad"].concat(cols).concat(["Total"]);
  const lista = Object.keys(grupos).map(function (k) { return grupos[k]; }).sort(function (a, b) {
    const sa = a.prov === "Sin proveedor" ? 1 : 0, sb = b.prov === "Sin proveedor" ? 1 : 0;
    return sa - sb || a.prov.localeCompare(b.prov) || a.prod.localeCompare(b.prod);
  });
  const out = [head], negrita = [head.map(function () { return "bold"; })], fondo = [head.map(function () { return "#EEEAE5"; })];
  // Sin precios (decision de noviembre 2026): por proveedor, todo seguido
  // (sin renglones en blanco).
  lista.forEach(function (g) {
    out.push([g.prov, g.prod, g.unidad].concat(cols.map(function (b) { return g.bares[b] || ""; })).concat([g.cant]));
    negrita.push(head.map(function (h, j) { return j === 0 || j === head.length - 1 ? "bold" : "normal"; }));
    fondo.push(head.map(function () { return "#FFFFFF"; }));
  });
  if (out.length === 1) {
    const que = (selBares.length ? " de " + selBares.join(", ") : "") + (selProvs.length ? " a " + elegidos_(arriba[3][0], proveedores).join(", ") : "");
    out.push(head.map(function (h, j) { return j ? "" : "No hay pedidos" + que + " entre esas fechas."; }));
    negrita.push(negrita[0].map(function () { return "normal"; }));
    fondo.push(head.map(function () { return "#FFFFFF"; }));
  }
  const ultimaFila = Math.max(sh.getLastRow(), RESPED_FILA);
  sh.getRange(RESPED_FILA, 1, ultimaFila - RESPED_FILA + 1, Math.max(sh.getMaxColumns(), 1)).clear();
  lugar_(sh, RESPED_FILA + out.length - 1, head.length);
  const rango = sh.getRange(RESPED_FILA, 1, out.length, head.length);
  rango.setValues(out);
  rango.setFontWeights(negrita);
  rango.setBackgrounds(fondo);
  sh.setFrozenRows(RESPED_FILA);
}

// ------------------------------------------------------------
// Menu "Armar mensaje de pedido" (diciembre 2026): con lo que muestra el
// Resumen de pedidos (fechas, bares y proveedores elegidos arriba) arma un
// mensaje por proveedor, separado por bar, solo con la lista de productos
// (sin saludo), y una ventana con un boton "Copiar" en cada uno.
// ------------------------------------------------------------
function mensajesDePedido_() {
  resumirPedidos_();
  const sh = central_().getSheetByName(SHEET_RESUMEN_PED);
  const ultima = sh.getLastRow();
  if (ultima <= RESPED_FILA) return [];
  const data = sh.getRange(RESPED_FILA, 1, ultima - RESPED_FILA + 1, sh.getLastColumn()).getValues();
  const head = data[0].map(function (v) { return String(v || "").trim(); });
  const fin = head.lastIndexOf("Total");
  if (fin < 4) return [];
  const bares = head.slice(3, fin);
  const cant = function (q) { return String(Math.round(Number(q) * 100) / 100).replace(".", ","); };
  const porProv = {}, orden = [];
  data.slice(1).forEach(function (r) {
    const prov = String(r[0] || "").trim(), prod = String(r[1] || "").trim();
    if (!prov || !prod) return;
    if (!porProv[prov]) { porProv[prov] = {}; orden.push(prov); }
    bares.forEach(function (b, i) {
      const q = r[3 + i];
      if (q === "" || q === null || !(Number(q) > 0)) return;
      const unidad = String(r[2] || "").trim().toLowerCase();
      (porProv[prov][b] = porProv[prov][b] || []).push("- " + cant(q) + (unidad ? " " + unidad : "") + " " + prod);
    });
  });
  return orden.map(function (prov) {
    const partes = bares.filter(function (b) { return porProv[prov][b]; }).map(function (b) {
      return "Para " + b + ":\n" + porProv[prov][b].join("\n");
    });
    return { proveedor: prov, texto: partes.join("\n\n") };
  }).filter(function (m) { return m.texto; });
}

function armarMensajePedido() {
  const msjs = mensajesDePedido_();
  const ui = SpreadsheetApp.getUi();
  if (!msjs.length) { ui.alert("No hay pedidos con lo que está elegido en el Resumen de pedidos (fechas, bares y proveedores)."); return; }
  const esc = function (t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  const bloques = msjs.map(function (m, i) {
    const filas = Math.min(Math.max(m.texto.split("\n").length, 3), 14);
    return '<div class="b"><div class="t"><span>' + esc(m.proveedor) + (m.proveedor === "Sin proveedor" ? ' <small>(completalo en el Maestro)</small>' : "") +
      '</span><button onclick="copiar(' + i + ', this)">Copiar</button></div>' +
      '<textarea id="m' + i + '" rows="' + filas + '" readonly>' + esc(m.texto) + '</textarea></div>';
  }).join("");
  const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><base target="_top"><style>' +
    'body{font-family:Arial,sans-serif;font-size:14px;color:#2B2024;margin:0;padding:4px 2px}' +
    '.b{border:1px solid #E0D8CF;border-radius:8px;padding:8px 10px;margin-bottom:10px}' +
    '.t{display:flex;justify-content:space-between;align-items:center;font-weight:bold;margin-bottom:6px;gap:8px}' +
    '.t small{font-weight:normal;color:#A33A2A}' +
    'button{padding:7px 16px;font-size:14px;font-weight:bold;background:#7A2E3E;color:#fff;border:0;border-radius:6px;cursor:pointer;white-space:nowrap}' +
    'button.ok{background:#2F6B45}' +
    'textarea{width:100%;box-sizing:border-box;font-family:inherit;font-size:13px;border:1px solid #E0D8CF;border-radius:6px;padding:6px;resize:vertical}' +
    '</style></head><body>' + bloques +
    '<script>function copiar(i,b){var t=document.getElementById("m"+i);t.focus();t.select();var ok=false;' +
    'try{ok=document.execCommand("copy");}catch(e){}' +
    'if(!ok&&navigator.clipboard){navigator.clipboard.writeText(t.value);ok=true;}' +
    'b.textContent=ok?"Copiado ✓":"Seleccionado: Ctrl+C";b.className=ok?"ok":"";' +
    'setTimeout(function(){b.textContent="Copiar";b.className="";},2500);}</script></body></html>';
  ui.showModalDialog(HtmlService.createHtmlOutput(html).setWidth(520).setHeight(560), "Mensajes de pedido (" + msjs.length + ")");
}

function filaPedidoCentral_(p, bar) {
  return [p.fecha, bar, p.pedido || p.id, p.categoria || "", p.proveedor || "", p.producto, p.codigo || "", p.cantidad,
    p.unidad || "", p.precio === null || p.precio === undefined ? "" : p.precio,
    p.subtotal === null || p.subtotal === undefined ? "" : p.subtotal, p.persona || "", p.nota || "", p.cargado || "",
    "En espera", p.id];
}

// Los pedidos de un bar: los de la central y, si quedaron, los viejos de la
// planilla del bar.
function readPedidosDelBar_(barNombre) {
  const out = [], vistos = {};
  const sh = central_().getSheetByName(SHEET_PEDIDOS);
  if (sh) {
    const nb = norm_(barNombre);
    const todas = sh.getDataRange().getValues();
    const C = colsPedidos_(todas[0]);
    todas.slice(1)
      .filter(function (r) { return r.length > C.id && String(r[C.id]) !== "" && norm_(r[1]) === nb; })
      .slice(-PEDIDOS_A_LA_APP).forEach(function (r) {
        vistos[String(r[C.id])] = true;
        out.push({
          id: String(r[C.id]), fecha: formatDate_(r[0]), pedido: String(r[2] || r[C.id]), categoria: cat_(r[3]),
          proveedor: String(r[4] || ""), producto: String(r[5]), codigo: C.codigo >= 0 ? String(r[C.codigo] || "") : "",
          cantidad: num_(r[C.cant]), unidad: String(r[C.unidad] || ""),
          precio: r[C.precio] === "" ? null : num_(r[C.precio]), subtotal: r[C.subtotal] === "" ? null : num_(r[C.subtotal]),
          persona: String(r[C.persona] || ""), nota: String(r[C.nota] || ""), cargado: formatDateTime_(r[C.cargado]),
          estado: String(r[C.estado] || "En espera")
        });
      });
  }
  readPedidos_().forEach(function (p) { if (!vistos[p.id]) out.push(p); });
  return out;
}

function readPedidos_() {
  const rows = readRows_(SHEET_PEDIDOS).filter(function (r) { return r[0] !== ""; });
  return rows.slice(-PEDIDOS_A_LA_APP).map(function (r) {
    return {
      id: String(r[0]), fecha: formatDate_(r[1]), pedido: String(r[2] || r[0]), categoria: cat_(r[3]),
      proveedor: String(r[4] || ""), producto: String(r[5]), cantidad: num_(r[6]), unidad: String(r[7] || ""),
      precio: r[8] === "" ? null : num_(r[8]), subtotal: r[9] === "" ? null : num_(r[9]),
      persona: String(r[10] || ""), nota: String(r[11] || ""), cargado: formatDateTime_(r[12])
    };
  });
}

function pedidoToRow_(p) {
  return [p.id, p.fecha, p.pedido || p.id, p.categoria || "", p.proveedor || "", p.producto, p.cantidad,
    p.unidad || "", p.precio === null || p.precio === undefined ? "" : p.precio,
    p.subtotal === null || p.subtotal === undefined ? "" : p.subtotal, p.persona || "", p.nota || "", p.cargado || ""];
}

function ahora_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss");
}

// Las dos listas de Config (unidades y cantidades) en una sola lectura.
function readListas_() {
  const out = { unidades: [], cantidades: [] };
  readRows_(SHEET_CONFIG).forEach(function (r) {
    const t = String(r[0]);
    if (out[t] && r[1] !== "") out[t].push(String(r[1]));
  });
  Object.keys(out).forEach(function (t) { if (!out[t].length) out[t] = (DEFAULT_CONFIG[t] || []).slice(); });
  return out;
}

function readLista_(tipo) {
  const out = [];
  readRows_(SHEET_CONFIG).forEach(function (r) {
    if (String(r[0]) === tipo && r[1] !== "") out.push(String(r[1]));
  });
  return out.length ? out : (DEFAULT_CONFIG[tipo] || []);
}

function ensureLista_(tipo) {
  const sh = getSheet_(SHEET_CONFIG, CONFIG_HEADERS);
  const tiene = readRows_(SHEET_CONFIG).some(function (r) { return String(r[0]) === tipo; });
  if (!tiene) (DEFAULT_CONFIG[tipo] || []).forEach(function (v) { sh.appendRow([tipo, v]); });
  return sh;
}

function deleteRowsWhere_(sh, col, value) {
  deleteRowsIf_(sh, function (r) { return String(r[col]) === String(value); });
}

function deleteRowsDeFecha_(sh, col, fecha) {
  deleteRowsIf_(sh, function (r) { return formatDate_(r[col]) === String(fecha); });
}

function deleteRowsIf_(sh, pasa) {
  const data = sh.getDataRange().getValues();
  let i = data.length - 1;
  while (i >= 1) {
    if (pasa(data[i])) {
      let start = i;
      while (start - 1 >= 1 && pasa(data[start - 1])) start--;
      sh.deleteRows(start + 1, i - start + 1);
      i = start - 1;
    } else {
      i--;
    }
  }
}

function conteoToRow_(c, codigos) {
  return [c.id, c.fecha, c.categoria || "", c.grupo || "", c.producto, (codigos && codigos[norm_(c.producto)]) || "",
    c.cantidad, c.unidad || "", c.persona || "", c.nota || "", c.cargado || "", c.carga || c.id];
}

// Codigo de Cuccina de cada producto del catalogo del bar (por nombre).
function codigosDelCatalogo_() {
  const m = {};
  readCatalogo_().forEach(function (p) { if (p.codigo) m[norm_(p.nombre)] = p.codigo; });
  return m;
}

// Desde noviembre 2026 Conteos lleva el Codigo al lado del Producto (para
// que Noel lo pueda importar en Cuccina). Las hojas de antes se acomodan
// solas la primera vez que se carga algo: se mete la columna (lo de la
// derecha se corre, sin perder nada) y se completa con el Catalogo.
function hojaConteos_() {
  const sh = getSheet_(SHEET_CONTEOS, CONTEO_HEADERS);
  if (norm_(sh.getRange(1, 6).getValue()) !== "codigo") {
    sh.insertColumnAfter(5);
    sh.getRange(1, 6).setValue("Código").setFontWeight("bold");
    const n = sh.getLastRow() - 1;
    if (n > 0) {
      const cod = codigosDelCatalogo_();
      sh.getRange(2, 6, n, 1).setValues(sh.getRange(2, 5, n, 1).getValues().map(function (r) { return [cod[norm_(r[0])] || ""]; }));
    }
  }
  return sh;
}

// Arma la hoja Resumen del bar (igual que antes). Si ya se leyeron los
// Conteos o los Cierres, se pasan para no leerlos de nuevo.
function rebuildResumen_(conteos, cierres) {
  conteos = conteos || readConteos_();
  const catalogo = readCatalogo_();
  const fechas = [];
  const valor = {};
  const cuando = {};
  conteos.forEach(function (c) {
    if (fechas.indexOf(c.fecha) < 0) fechas.push(c.fecha);
    const k = c.producto + "|" + c.fecha;
    if (!(k in cuando) || String(c.cargado) >= String(cuando[k])) { cuando[k] = c.cargado; valor[k] = c.cantidad; }
  });
  fechas.sort().reverse();
  const cols = fechas.slice(0, RESUMEN_FECHAS);

  const productos = catalogo.map(function (p) { return p; });
  const enLista = {};
  productos.forEach(function (p) { enLista[p.nombre] = true; });
  conteos.forEach(function (c) {
    if (!enLista[c.producto]) {
      enLista[c.producto] = true;
      productos.push({ nombre: c.producto, categoria: c.categoria, grupo: "", unidad: c.unidad, familia: "", contenido: "" });
    }
  });
  const ordenCat = function (c) { return c === "Barra" ? 0 : c === "Cocina" ? 1 : 2; };
  const famOrden = {};
  productos.forEach(function (p, i) {
    const k = p.categoria + "|" + (p.familia || "");
    if (!(k in famOrden)) famOrden[k] = i;
    p._i = i;
  });
  productos.sort(function (a, b) {
    return ordenCat(a.categoria) - ordenCat(b.categoria) ||
      famOrden[a.categoria + "|" + (a.familia || "")] - famOrden[b.categoria + "|" + (b.familia || "")] ||
      a._i - b._i;
  });

  const anterior = function (nombre, i) {
    for (let j = i + 1; j < fechas.length; j++) {
      const k = nombre + "|" + fechas[j];
      if (k in valor) return valor[k];
    }
    return null;
  };

  const cerradas = fechasCerradas_(cierres);
  const FIJAS = 6;
  const header = ["Categoría", "Familia", "Top 10", "Producto", "Contenido", "Unidad"];
  cols.forEach(function (f) {
    const p = f.split("-");
    header.push((p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : f) + (cerradas[f] ? " (cerrado)" : ""));
    header.push("Dif.");
  });
  const rows = [header];
  const fondos = [header.map(function (h, i) { return i >= FIJAS && h === "Dif." ? "#EEEAE5" : "#FFFFFF"; })];
  const letras = [header.map(function () { return "#000000"; })];
  const negritas = [header.map(function () { return "bold"; })];
  productos.forEach(function (p) {
    const row = [p.categoria, p.familia || "", p.grupo === "Top 10" ? "Sí" : "", p.nombre, p.contenido || "", p.unidad];
    const fondo = row.map(function () { return "#FFFFFF"; });
    const letra = row.map(function () { return "#000000"; });
    const negrita = row.map(function () { return "normal"; });
    cols.forEach(function (f, i) {
      const k = p.nombre + "|" + f;
      const hay = k in valor ? valor[k] : null;
      const antes = hay === null ? null : anterior(p.nombre, i);
      row.push(hay === null ? "" : hay);
      fondo.push("#FFFFFF"); letra.push("#000000"); negrita.push("normal");
      if (hay === null || antes === null) {
        row.push(""); fondo.push("#F7F5F2"); letra.push("#000000"); negrita.push("normal");
        return;
      }
      const dif = Math.round((hay - antes) * 100) / 100;
      const fuerte = dif < 0 && (antes > 0 ? -dif / antes > BAJA_FUERTE : true);
      row.push(dif);
      fondo.push(fuerte ? "#F6D5CF" : "#F7F5F2");
      letra.push(dif < 0 ? "#A33A2A" : dif > 0 ? "#2F6B45" : "#6E6166");
      negrita.push(fuerte ? "bold" : "normal");
    });
    rows.push(row); fondos.push(fondo); letras.push(letra); negritas.push(negrita);
  });

  let sh = ss_().getSheetByName(SHEET_RESUMEN);
  if (!sh) sh = ss_().insertSheet(SHEET_RESUMEN);
  sh.clear();
  // Una hoja nueva tiene 26 columnas: con mas de 10 fechas no entraba.
  lugar_(sh, rows.length, header.length);
  const rango = sh.getRange(1, 1, rows.length, header.length);
  rango.setValues(rows);
  rango.setBackgrounds(fondos);
  rango.setFontColors(letras);
  rango.setFontWeights(negritas);
  // Las columnas "Dif." con signo (+2 / -3), todas de una vez.
  const difs = [];
  for (let c = FIJAS + 2; c <= header.length; c += 2) difs.push(colLetra_(c) + "2:" + colLetra_(c) + rows.length);
  if (rows.length > 1 && difs.length) sh.getRangeList(difs).setNumberFormat("+0.##;-0.##;0");
  sh.setFrozenRows(1);
  sh.setFrozenColumns(4);
}

// 1 → A, 27 → AA.
function colLetra_(n) {
  let s = "";
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// El bar pedido, si esa persona puede entrar (si no lo encuentra en la
// memoria rapida, mira la planilla: puede ser un permiso recien dado).
function barPermitido_(yo, barNombre) {
  const buscar = function (q) { return q.baresPermitidos.filter(function (b) { return b.nombre === String(barNombre); })[0]; };
  let bar = buscar(yo);
  if (!bar && !yo.fresco) {
    const otra = quien_(yo.clave, true);
    if (otra) { bar = buscar(otra); if (bar) yo.baresPermitidos = otra.baresPermitidos; }
  }
  return bar || null;
}

// Abre la planilla del bar pedido, si esa persona puede entrar.
function abrirBar_(yo, barNombre) {
  const bar = barPermitido_(yo, barNombre);
  if (!bar) return null;
  SS = SpreadsheetApp.openById(bar.id);
  return bar;
}

// Lo leido en un pedido anterior no sirve para este.
function olvidar_() { CATALOGO_ = null; MAESTRO_ = null; PB_ = null; PRECIOS_ = null; EQUIV_ = null; PROV_BEBIDA_ = null; SS = null; CACHE_LEIDO_ = {}; }

function doGet(e) {
  olvidar_();
  cachePrecargar_(["pb", "pv"]);
  try {
    return doGet_(e);
  } catch (err) {
    // Que la app pueda mostrar el motivo en vez de "sin conexion".
    return jsonOut_({ error: "servidor", detalle: String(err && err.message || err) });
  }
}

function doGet_(e) {
  const p = (e && e.parameter) || {};
  const yo = quien_(p.clave);
  if (!yo) return jsonOut_({ error: "clave" });
  const quienSoy = { persona: yo.persona, rol: yo.rol, bares: yo.baresPermitidos.map(function (b) { return b.nombre; }) };
  const action = p.action || "get_all";
  if (action === "whoami") return jsonOut_({ yo: quienSoy });
  if (action === "get_all") {
    const bar = abrirBar_(yo, p.bar);
    if (!bar) return jsonOut_({ error: "sin acceso", yo: quienSoy });
    const admin = yo.rol === ROL_ADMIN;
    const catalogo = readCatalogo_();
    const listas = readListas_();
    // La app nueva (mae=1) ya no usa precios: solo hace falta para los
    // "Nuevos en las compras" del administrador.
    const pr = p.mae && !admin ? { precios: {}, extras: [], nuevos: [] } : preciosDelBar_(bar, catalogo, admin);
    // Solo los ultimos DIAS_A_LA_APP dias de stock (los de antes quedan en
    // la planilla). "desde" = el dia mas viejo que se manda.
    const conteos = readConteos_();
    const fechas = {};
    conteos.forEach(function (c) { fechas[c.fecha] = true; });
    const dias = Object.keys(fechas).sort().reverse();
    const desde = dias.length > DIAS_A_LA_APP ? dias[DIAS_A_LA_APP - 1] : "";
    return jsonOut_({
      yo: quienSoy,
      conteos: desde ? conteos.filter(function (c) { return c.fecha >= desde; }) : conteos,
      desde: desde,
      productos: catalogo,
      unidades: listas.unidades,
      cantidades: listas.cantidades,
      cierres: readCierres_(),
      pedidos: readPedidosDelBar_(bar.nombre),
      precios: p.mae ? {} : pr.precios,
      whatsapp: bar.whatsapp,
      compras_nuevas: admin ? pr.nuevos : [],
      // Para los pedidos: los productos del Maestro (la app nueva pide
      // mae=1; la de antes usa compras_pedido y precios).
      maestro: productosParaPedidos_(catalogo, bar.nombre),
      compras_pedido: p.mae ? [] : otrosParaPedidos_(catalogo, pr.extras, bar.nombre),
      planilla: admin ? "https://docs.google.com/spreadsheets/d/" + bar.id + "/edit" : ""
    });
  }
  return jsonOut_({ error: "accion desconocida" });
}

function doPost(e) {
  olvidar_();
  cachePrecargar_(["pb", "pv"]);
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonOut_({ ok: false, error: "body invalido" });
  }
  const yo = quien_(body.clave);
  // Clave que no sirve: no se descarta nada, queda guardado en el celular.
  if (!yo) return jsonOut_({ ok: false, error: "clave" });
  const action = body.action;
  if ((ACCIONES_ROL[yo.rol] || []).indexOf(action) < 0) {
    return jsonOut_({ ok: false, error: "sin permiso", descartar: true });
  }

  // La planilla del bar se abre antes de esperar el candado (asi el candado
  // dura menos). Los pedidos y las equivalencias van a la planilla central:
  // no hace falta abrir la del bar.
  let barAbierto;
  try {
    const soloCentral = /^pedido_|^equiv_set$|^maestro_prov$/.test(action);
    barAbierto = soloCentral ? barPermitido_(yo, body.bar) : abrirBar_(yo, body.bar);
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
  if (!barAbierto) return jsonOut_({ ok: false, error: "sin acceso" });

  // Candado: si dos celulares mandan cambios al mismo tiempo, se procesan
  // de a uno para que no se pisen.
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return jsonOut_({ ok: false, error: "planilla ocupada" });
  }
  try {
    // Lo que se guarda queda a nombre de quien es de verdad (por su clave).
    const persona = yo.persona;
    // La app reintenta los envios que no pudo confirmar, asi que cada
    // accion tiene que poder repetirse sin duplicar.
    if (action === "add") {
      const cierres = readCierres_();
      const cerradas = fechasCerradas_(cierres);
      if ((body.conteos || []).some(function (c) { return c && cerradas[c.fecha]; })) {
        return jsonOut_({ ok: false, error: "el stock de ese dia esta cerrado", descartar: true });
      }
      const sh = hojaConteos_();
      const filas = sh.getDataRange().getValues();
      const existentes = {};
      filas.forEach(function (r) { existentes[String(r[0])] = true; });
      const codigos = codigosDelCatalogo_();
      const nuevas = (body.conteos || [])
        .filter(function (c) { return c && c.id && !existentes[String(c.id)]; })
        .map(function (c) { c.persona = persona; return conteoToRow_(c, codigos); });
      if (nuevas.length) {
        lugar_(sh, filas.length + nuevas.length, 0);
        sh.getRange(filas.length + 1, 1, nuevas.length, CONTEO_HEADERS.length).setValues(nuevas);
        rebuildResumen_(conteosDeFilas_(filas.slice(1).concat(nuevas), true), cierres);
      }

    } else if (action === "pedido_add") {
      // Va a la hoja Pedidos de la planilla central (no a la del bar).
      const sh = hojaPedidosCentral_();
      const existentes = {};
      const ultima = sh.getLastRow();
      if (ultima > 1) sh.getRange(2, COL_ID, ultima - 1, 1).getValues().forEach(function (r) { existentes[String(r[0])] = true; });
      const nuevas = (body.items || [])
        .filter(function (p) { return p && p.id && !existentes[String(p.id)]; })
        .map(function (p) { p.persona = persona; return filaPedidoCentral_(p, barAbierto.nombre); });
      if (nuevas.length) {
        lugar_(sh, ultima + nuevas.length, 0);
        sh.getRange(ultima + 1, 1, nuevas.length, PEDIDOS_CENTRAL_HEADERS.length).setValues(nuevas);
      }

    } else if (action === "pedido_edit" || action === "pedido_delete") {
      // Modificar o borrar un pedido: solo mientras todo este "En espera", y
      // el encargado solo los suyos. Borrar lo saca de la planilla.
      const sh = hojaPedidosCentral_();
      const pid = String(body.pedido || "");
      const data = sh.getDataRange().getValues();
      const nb = norm_(barAbierto.nombre);
      const filas = [];
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][2]) === pid && norm_(data[i][1]) === nb) filas.push(i + 1);
      }
      const suyas = filas.map(function (f) { return data[f - 1]; });
      if (suyas.some(function (r) { return String(r[COL_ESTADO - 1] || "En espera") !== "En espera"; })) {
        return jsonOut_({ ok: false, error: "el pedido ya fue recibido o cancelado", descartar: true });
      }
      if (yo.rol !== ROL_ADMIN && suyas.some(function (r) { return String(r[COL_PERSONA - 1]) !== persona; })) {
        return jsonOut_({ ok: false, error: "sin permiso", descartar: true });
      }
      // Se borran de abajo hacia arriba (los renglones de un pedido van juntos).
      for (let j = filas.length - 1; j >= 0; j--) {
        let k = j;
        while (k > 0 && filas[k - 1] === filas[k] - 1) k--;
        sh.deleteRows(filas[k], filas[j] - filas[k] + 1);
        j = k;
      }
      if (action === "pedido_edit") {
        const nuevas = (body.items || []).filter(function (p) { return p && p.id; })
          .map(function (p) { p.persona = suyas.length ? String(suyas[0][COL_PERSONA - 1]) : persona; p.pedido = pid; return filaPedidoCentral_(p, barAbierto.nombre); });
        if (nuevas.length) {
          const ultima = sh.getLastRow();
          lugar_(sh, ultima + nuevas.length, 0);
          sh.getRange(ultima + 1, 1, nuevas.length, PEDIDOS_CENTRAL_HEADERS.length).setValues(nuevas);
        }
      }

    } else if (action === "maestro_prov") {
      // Un encargado o un administrador agrega un proveedor a un producto.
      const r = agregarProveedorMaestro_(String(body.producto || "").trim(), String(body.proveedor || "").trim());
      if (!r.ok) return jsonOut_(r);

    } else if (action === "equiv_set") {
      // "Este nombre de las compras es tal producto del stock" (o "No es stock").
      const compra = String(body.compra || "").trim(), producto = String(body.producto || "").trim();
      if (compra && producto) {
        const sh = hojaCentral_(SHEET_EQUIV, EQUIV_HEADERS);
        const data = sh.getDataRange().getValues();
        let existe = false;
        for (let i = 1; i < data.length; i++) if (norm_(data[i][0]) === norm_(compra) && norm_(data[i][1]) === norm_(producto)) existe = true;
        if (!existe) { sh.appendRow([compra, producto]); nuevaVersionPrecios_(); }
      }

    } else if (action === "delete_carga") {
      deleteRowsWhere_(hojaConteos_(), COL_CARGA, body.carga);
      rebuildResumen_();

    } else if (action === "cerrar") {
      const cierres = readCierres_();
      if (!fechasCerradas_(cierres)[body.fecha]) {
        getSheet_(SHEET_CIERRES, CIERRES_HEADERS).appendRow([body.fecha, persona, ahora_()]);
        rebuildResumen_(null, cierres.concat([{ fecha: String(body.fecha) }]));
      }

    } else if (action === "reabrir") {
      deleteRowsDeFecha_(getSheet_(SHEET_CIERRES, CIERRES_HEADERS), 0, body.fecha);
      rebuildResumen_();

    } else if (action === "delete_dia") {
      deleteRowsDeFecha_(hojaConteos_(), 1, body.fecha);
      deleteRowsDeFecha_(getSheet_(SHEET_CIERRES, CIERRES_HEADERS), 0, body.fecha);
      rebuildResumen_();

    } else if (action === "replace_carga") {
      const sh = hojaConteos_();
      deleteRowsWhere_(sh, COL_CARGA, body.carga);
      const codigos = codigosDelCatalogo_();
      const nuevas = (body.conteos || []).filter(function (c) { return c && c.id; }).map(function (c) {
        c.carga = body.carga;
        return conteoToRow_(c, codigos);
      });
      if (nuevas.length) {
        const desde = sh.getLastRow() + 1;
        lugar_(sh, desde + nuevas.length - 1, 0);
        sh.getRange(desde, 1, nuevas.length, CONTEO_HEADERS.length).setValues(nuevas);
      }
      rebuildResumen_();

    } else if (action === "product_set") {
      const p = body.producto;
      ensureCatalogoHeaders_();
      const sh = getSheet_(SHEET_CATALOGO, CATALOGO_HEADERS);
      const row = [p.nombre, p.categoria || "Barra", p.grupo === "Top 10" ? "Top 10" : "Resto", p.unidad || "",
        p.familia || "", p.contenido || ""];
      const data = sh.getDataRange().getValues();
      let found = -1;
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][0]) === String(p.nombre)) { found = i + 1; break; }
      }
      if (found > 0) sh.getRange(found, 1, 1, row.length).setValues([row]);
      else sh.appendRow(row);
      CATALOGO_ = null;
      rebuildResumen_();

    } else if (action === "product_remove") {
      deleteRowsWhere_(getSheet_(SHEET_CATALOGO, CATALOGO_HEADERS), 0, body.nombre);
      CATALOGO_ = null;
      rebuildResumen_();

    } else if (action === "config_add") {
      const sh = ensureLista_(String(body.list));
      const existe = readRows_(SHEET_CONFIG).some(function (r) {
        return String(r[0]) === String(body.list) && String(r[1]) === String(body.value);
      });
      if (!existe) sh.appendRow([body.list, body.value]);

    } else if (action === "config_remove") {
      const sh = ensureLista_(String(body.list));
      const data = sh.getDataRange().getValues();
      for (let i = data.length - 1; i >= 1; i--) {
        if (String(data[i][0]) === String(body.list) && String(data[i][1]) === String(body.value)) {
          sh.deleteRow(i + 1);
          break;
        }
      }

    } else {
      // Nunca hay una accion que borre la planilla entera y la reemplace
      // con lo de un celular.
      return jsonOut_({ ok: false, error: "accion desconocida" });
    }
    // La hoja "Resumen de pedidos" queda al dia con cada pedido.
    if (/^pedido_/.test(action)) {
      try { resumirPedidos_(); } catch (err) {}
    }
    return jsonOut_({ ok: true });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// ------------------------------------------------------------
// Menu "Agregar productos desde Excel de Cuccina" (diciembre 2026, pedido
// de Noel para los vinos de Hugo): se elige el bar y su "Detalle de
// Compras"; la ventana muestra lo nuevo agrupado (Vinos, Otras bebidas,
// Cocina, Limpieza, Descartables) y se elige que agregar (Vinos viene
// marcado). Lo nuevo va al Maestro con Bares = ese bar (solo ese bar lo ve
// en los pedidos) y sus proveedores (hasta 3, el que mas se le compro
// primero). Lo que ya esta en el Maestro no se toca (decision de Ignacio:
// si ya estaba para todos, sigue para todos).
// ------------------------------------------------------------
// Lo que venden tambien las distribuidoras de vino o dice "blanco" y no es
// vino (vermuts, gin, ron blanco, aperitivos…).
const NO_ES_VINO_ = /vermu|vermou|\bgin\b|\bron\b|whisk|fernet|aperitivo|aperol|campari|licor|tequila|vodka|bitter|cerveza|\bagua\b|soda|tonica|coca|sprite|fanta|hielo|jugo/;
const GRUPOS_IMPORT_ = ["Vinos", "Otras bebidas", "Cocina", "Limpieza", "Descartables"];
function productosDelReporte_(filas) {
  const datos = prepararReporte_(filas);
  const c = columnasCompras_(datos[0]);
  const porNombre = {}, lista = [];
  let prov = "";
  datos.slice(1).forEach(function (r) {
    if (columnasCompras_(r)) return; // titulos repetidos
    const val = function (j) { return j >= 0 && r[j] !== undefined && r[j] !== null ? r[j] : ""; };
    if (c.prov >= 0 && String(val(c.prov)).trim()) prov = String(val(c.prov)).trim();
    const nombre = String(val(c.nom)).trim();
    if (!nombre || /^total/i.test(nombre) || NO_ES_PRODUCTO_.test(norm_(nombre))) return;
    if (c.tipo >= 0 && /^n\.? ?c\b|credito/i.test(norm_(val(c.tipo)))) return;
    const fam = norm_(val(c.familia)), medida = c.medida >= 0 ? String(val(c.medida)).trim() : "";
    const p = prov.replace(/\s*\(\d+\)\s*$/, "");
    let grupo = "";
    if (c.familia < 0 || /barra/.test(fam)) {
      const porUnidad = !medida || /^unid/.test(norm_(medida));
      const n = norm_(nombre);
      grupo = porUnidad && !NO_ES_VINO_.test(n) && (CEPAS_.test(n) || /\bsauv\b|riesling|petit verdot/.test(n) || PROV_VINO_.test(norm_(p))) ? "Vinos" : "Otras bebidas";
    } else if (/cocina/.test(fam)) grupo = "Cocina";
    else if (/limpieza/.test(fam)) grupo = "Limpieza";
    else if (/descartable/.test(fam)) grupo = "Descartables";
    if (!grupo) return; // gastos fijos, logistica, marketing, etc.: no son productos para pedir
    const k = norm_(nombre);
    let x = porNombre[k];
    if (!x) { x = porNombre[k] = { nombre: nombre, grupo: grupo, medida: medida, provs: {} }; lista.push(x); }
    if (p) x.provs[p] = (x.provs[p] || 0) + 1;
  });
  return lista.map(function (x) {
    const provs = Object.keys(x.provs).sort(function (a, b) { return x.provs[b] - x.provs[a]; });
    const cat = x.grupo === "Vinos" || x.grupo === "Otras bebidas" ? "Barra" : x.grupo;
    const um = unidadDeMedida_(x.medida);
    const unidad = x.grupo === "Vinos" ? "Botellas" : um && um !== x.medida ? um : /\bkg\b|x ?kg|kilo/i.test(x.nombre) ? "Kilos" : "Unidades";
    return { nombre: x.nombre, grupo: x.grupo, categoria: cat, familia: x.grupo === "Vinos" ? "Vinos" : FAMILIA_OTROS, unidad: unidad, proveedores: provs };
  });
}

// Lo que trae el Excel y no esta en el Maestro, por grupo (para la ventana).
function analizarImportacion(bar, filas) {
  const prods = productosDelReporte_(filas);
  const sh = central_().getSheetByName(SHEET_MAESTRO);
  const en = {};
  filasMaestro_(sh ? sh.getDataRange().getValues() : []).forEach(function (x) { en[norm_(x.producto)] = true; });
  return GRUPOS_IMPORT_.map(function (g) {
    const delGrupo = prods.filter(function (p) { return p.grupo === g; });
    return { grupo: g, nuevos: delGrupo.filter(function (p) { return !en[norm_(p.nombre)]; }).map(function (p) { return p.nombre; }),
      yaEstan: delGrupo.filter(function (p) { return en[norm_(p.nombre)]; }).length };
  }).filter(function (x) { return x.nuevos.length || x.yaEstan; });
}

// "elegidos": los nombres tildados en la ventana.
function importarAlMaestro(bar, filas, elegidos) {
  const ok = {};
  (elegidos || []).forEach(function (n) { ok[norm_(n)] = true; });
  const prods = productosDelReporte_(filas).filter(function (p) { return ok[norm_(p.nombre)]; });
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error("La planilla está ocupada; probá de nuevo en un rato.");
  try {
    const sh = central_().getSheetByName(SHEET_MAESTRO) || hojaCentral_(SHEET_MAESTRO, MAESTRO_HEADERS);
    acomodarMaestro_(sh);
    const data = sh.getDataRange().getValues();
    const donde = {};
    for (let i = 1; i < data.length; i++) { const k = norm_(data[i][0]); if (k && !(k in donde)) donde[k] = i; }
    const nuevas = [];
    prods.forEach(function (p) {
      const k = norm_(p.nombre);
      if (k in donde) return; // ya esta: no se toca
      donde[k] = -1;
      const r = [p.nombre, p.categoria, p.familia, p.unidad];
      for (let j = 0; j < MAESTRO_PROVS; j++) r.push(p.proveedores[j] || "");
      r.push(bar);
      nuevas.push(r);
    });
    if (nuevas.length) {
      const desde = sh.getLastRow() + 1;
      lugar_(sh, desde + nuevas.length - 1, MAESTRO_HEADERS.length);
      sh.getRange(desde, 1, nuevas.length, MAESTRO_HEADERS.length).setValues(nuevas);
    }
    MAESTRO_ = null;
    nuevaVersionPrecios_();
    return { agregados: nuevas.length };
  } finally {
    lock.releaseLock();
  }
}

function importarProductosVentana() {
  const bares = leerBares_().map(function (b) { return b.nombre; });
  const html = HtmlService.createHtmlOutput(VENTANA_IMPORTAR.replace("__BARES__", JSON.stringify(bares)))
    .setWidth(500).setHeight(600);
  SpreadsheetApp.getUi().showModalDialog(html, "Agregar productos desde Excel de Cuccina");
}

const VENTANA_IMPORTAR = '<!DOCTYPE html><html><head><meta charset="utf-8"><base target="_top">' +
  '<script src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"></script>' +
  '<style>body{font-family:Arial,sans-serif;font-size:14px;color:#2B2024}label{display:block;font-weight:bold;margin:12px 0 4px}' +
  'select,input[type=file]{width:100%;padding:6px;font-size:14px}#msg{margin-top:12px;line-height:1.4}' +
  'button{margin-top:14px;padding:10px 18px;font-size:15px;font-weight:bold;background:#7A2E3E;color:#fff;border:0;border-radius:8px;cursor:pointer}' +
  'button:disabled{opacity:.5}.err{color:#A33A2A}.ok{color:#2F6B45}.g{border:1px solid #E0D8CF;border-radius:8px;padding:8px 10px;margin-top:8px}' +
  '.g label{display:inline;font-weight:bold;margin:0}.g small{color:#6E6166}details{margin-top:4px;font-size:12px;color:#6E6166}' +
  '.ayuda{font-size:12px;color:#6E6166;margin-top:4px}</style></head><body>' +
  '<label>¿De qué bar son las compras?</label><select id="bar"></select>' +
  '<label>Detalle de Compras de Cuccina (Excel)</label><input type="file" id="archivo" accept=".xlsx,.xls,.csv">' +
  '<select id="hoja" style="display:none;margin-top:6px"></select>' +
  '<div class="ayuda">Lo que agregues va al Maestro solo para ese bar (columna Bares). Lo que ya está en el Maestro no se toca.</div>' +
  '<div id="grupos"></div><button id="agregar" style="display:none">Agregar al Maestro</button><div id="msg"></div>' +
  '<script>' +
  'var BARES=__BARES__;var libro=null,filas=null;var s=document.getElementById("bar");' +
  'BARES.forEach(function(x){var o=document.createElement("option");o.value=o.textContent=x;s.appendChild(o);});' +
  'var hugo=BARES.filter(function(x){return /hugo/i.test(x);})[0];if(hugo)s.value=hugo;' +
  'function msg(t,c){var m=document.getElementById("msg");m.className=c||"";m.textContent=t;}' +
  'function esc(t){return String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;");}' +
  'function fecha(v){function p(n){return(n<10?"0":"")+n;}return v.getFullYear()+"-"+p(v.getMonth()+1)+"-"+p(v.getDate());}' +
  'function leerHoja(){var h=libro.Sheets[document.getElementById("hoja").value];' +
  'filas=XLSX.utils.sheet_to_json(h,{header:1,raw:true,defval:""}).map(function(r){return r.map(function(v){return v instanceof Date?fecha(v):v;});})' +
  '.filter(function(r){return r.some(function(v){return v!=="";});});analizar();}' +
  'function analizar(){document.getElementById("grupos").innerHTML="";document.getElementById("agregar").style.display="none";msg("Mirando qué trae…");' +
  'google.script.run.withSuccessHandler(function(gs){var hay=false;var html=gs.map(function(g,i){if(g.nuevos.length)hay=true;var marc=g.grupo==="Vinos";' +
  'return \'<div class="g"><input type="checkbox" class="todo" data-g="\'+i+\'" id="c\'+i+\'"\'+(marc&&g.nuevos.length?" checked":"")+(g.nuevos.length?"":" disabled")+\'> \'+' +
  '\'<label for="c\'+i+\'">\'+esc(g.grupo)+\'</label> <small>\'+g.nuevos.length+\' nuevos\'+(g.yaEstan?\', \'+g.yaEstan+\' ya están\':"")+\'</small>\'+' +
  '(g.nuevos.length?\'<details><summary>Ver cuáles (podés destildar alguno)</summary>\'+g.nuevos.map(function(n){return \'<div><label style="font-weight:normal"><input type="checkbox" class="it g\'+i+\'" value="\'+esc(n).replace(/"/g,"&quot;")+\'"\'+(marc?" checked":"")+\'> \'+esc(n)+\'</label></div>\';}).join("")+\'</details>\':"")+\'</div>\';}).join("");' +
  'document.getElementById("grupos").innerHTML=html||"";document.getElementById("agregar").style.display=hay?"inline-block":"none";' +
  '[].forEach.call(document.querySelectorAll(".todo"),function(t){t.addEventListener("change",function(){[].forEach.call(document.querySelectorAll(".it.g"+t.getAttribute("data-g")),function(x){x.checked=t.checked;});});});' +
  'msg(hay?"Tildá lo que querés agregar (Vinos ya viene tildado).":(gs.length?"No hay productos nuevos: todo lo de este Excel ya está en el Maestro.":"No encontré productos en ese Excel."),hay?"":"ok");})' +
  '.withFailureHandler(function(e){msg("No pude leerlo: "+e.message,"err");}).analizarImportacion(s.value,filas);}' +
  'document.getElementById("archivo").addEventListener("change",function(e){var f=e.target.files[0];if(!f)return;' +
  'if(typeof XLSX==="undefined"){msg("No se pudo cargar el lector de Excel. Revisá la conexión y volvé a abrir esta ventana.","err");return;}' +
  'msg("Leyendo el Excel…");var r=new FileReader();r.onload=function(){try{libro=XLSX.read(new Uint8Array(r.result),{type:"array",cellDates:true});}' +
  'catch(err){msg("No pude leer ese archivo: "+err.message,"err");return;}var h=document.getElementById("hoja");h.innerHTML="";' +
  'libro.SheetNames.forEach(function(x){var o=document.createElement("option");o.value=o.textContent=x;h.appendChild(o);});' +
  'var dep=libro.SheetNames.filter(function(x){return /depurad|^compras|detalle/i.test(x);})[0];if(dep)h.value=dep;' +
  'h.style.display=libro.SheetNames.length>1?"block":"none";leerHoja();};r.readAsArrayBuffer(f);});' +
  'document.getElementById("hoja").addEventListener("change",leerHoja);s.addEventListener("change",function(){if(filas)analizar();});' +
  'document.getElementById("agregar").addEventListener("click",function(){' +
  'var gs=[].slice.call(document.querySelectorAll("#grupos input.it:checked")).map(function(x){return x.value;});' +
  'if(!gs.length){msg("No hay nada tildado.","err");return;}var b=this;b.disabled=true;msg("Agregando…");' +
  'google.script.run.withSuccessHandler(function(res){b.disabled=false;' +
  'msg("Listo: "+res.agregados+" productos nuevos en el Maestro para "+s.value+". La app ya los toma.","ok");analizarDespues();})' +
  '.withFailureHandler(function(e){b.disabled=false;msg("No se agregó: "+e.message,"err");}).importarAlMaestro(s.value,filas,gs);});' +
  'function analizarDespues(){var m=document.getElementById("msg").textContent;analizar();setTimeout(function(){msg(m,"ok");},1500);}' +
  '</script></body></html>';

