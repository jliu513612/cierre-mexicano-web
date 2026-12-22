// Pagina «Mi cuenta». Solo habla con /cuenta/* de este mismo sitio (netlify/functions/cuenta.mjs); no guarda nada en el
// navegador: la sesion es una cookie que este script no puede leer.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const VISTAS = ['cargando', 'cerrada', 'fallo', 'acceso', 'cuenta'];
  const ver = v => VISTAS.forEach(x => { $(x).hidden = x !== v; });

  const ERRORES = {
    correo_invalido: 'Escribe un correo válido.',
    correo_no_enviado: 'No pudimos enviar el código. Inténtalo de nuevo en unos minutos.',
    codigo_incorrecto: 'El código no es correcto o ya venció. Revísalo o pide otro.',
    demasiados_intentos: 'Demasiados intentos. Espera un minuto y vuelve a intentarlo.',
    codigo_no_valido: 'Ese código de activación no existe. Revísalo en el correo de tu compra.',
    sin_servicio: 'No pudimos conectar con el servicio. Inténtalo de nuevo en unos minutos.',
  };
  const texto = c => ERRORES[c] || ERRORES.sin_servicio;

  async function pedir(ruta, cuerpo) {
    try {
      const r = await fetch('/cuenta/' + ruta, cuerpo === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
      if (r.status === 429) return { error: 'demasiados_intentos' };
      const d = await r.json();
      return r.ok || d.error ? d : { error: 'sin_servicio' };
    } catch { return { error: 'sin_servicio' }; }
  }

  // Todo el texto entra con textContent: nada de lo que responde el servidor se interpreta como HTML.
  function nodo(etiqueta, clase, contenido) {
    const n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    for (const c of [].concat(contenido === undefined ? [] : contenido)) n.append(c);
    return n;
  }
  const fecha = s => new Date(s.length === 10 ? s + 'T12:00' : s).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  const hoy = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

  const ESTADO = {
    pagada: ['bien', 'Pagada'], pendiente: ['ojo', 'Pago pendiente', 'Cuando se confirme tu pago, te enviaremos el código de activación por correo.'],
    revision: ['ojo', 'En revisión', 'Estamos revisando tu pago. Si tienes dudas, escríbenos por WhatsApp.'],
    reembolso_parcial: ['ojo', 'Reembolso parcial', 'Por ahora no puedes activar más equipos con esta compra.'],
    reembolsada: ['', 'Reembolsada'], fallida: ['mal', 'Pago no completado'],
  };
  const FACTURA = { emitida: 'Emitida', global: 'Incluida en la factura global', cancelada_reembolso: 'Cancelada por reembolso' };

  function estadoDe(o) {
    if (!o.evaluacion) return ESTADO[o.estado] || ['', 'En proceso'];
    return o.codigo_estado === 'anulado' ? ['', 'Evaluación terminada'] : ['bien', 'Evaluación'];
  }
  function equipo(l) {
    if (l.estado !== 'vigente') return ['', l.estado === 'reemplazada' ? 'Reemplazado' : 'Dado de baja'];
    return l.expira < hoy() ? ['mal', 'Venció el ' + fecha(l.expira)] : ['bien', 'Vence el ' + fecha(l.expira)];
  }
  function renovacion(s) {
    if (s.renueva && ['past_due', 'unpaid', 'incomplete'].includes(s.estado)) return 'No pudimos cobrar la renovación. Actualiza tu tarjeta.';
    if (!s.hasta) return s.renueva ? 'Automática' : 'Desactivada';
    return s.renueva ? 'Automática: el ' + fecha(s.hasta) : 'Desactivada: puedes usarlo hasta el ' + fecha(s.hasta);
  }
  function administrar(o) {
    if (!o.suscripcion.administrar) return nodo('p', 'chico bajo', 'Para cambiar la renovación, entra con el correo de la compra.');
    const boton = nodo('button', 'btn', 'Administrar renovación y pago'), error = nodo('p', 'error');
    error.hidden = true; error.setAttribute('role', 'alert');
    boton.onclick = async () => {
      boton.disabled = true; error.hidden = true;
      const r = await pedir('portal', { orden: o.orden });
      if (r.url) return location.assign(r.url);
      boton.disabled = false;
      if (r.error === 'sin_sesion') return ver('acceso');
      error.textContent = texto(r.error); error.hidden = false;
    };
    return nodo('div', 'bajo', [boton, error]);
  }
  function tarjeta(o) {
    const [clase, nombre, detalle] = estadoDe(o);
    const caja = nodo('article', 'orden', [nodo('div', 'cabeza', [nodo('h2', '', o.concepto || o.plan), nodo('span', 'estado ' + clase, nombre)])]);
    if (detalle) caja.append(nodo('p', 'chico bajo', detalle));
    const dl = nodo('dl');
    const dato = (k, v) => dl.append(nodo('dt', '', k), nodo('dd', '', v));
    dato(o.evaluacion ? 'Enviada' : 'Compra', fecha(o.creada));
    if (o.suscripcion) dato('Renovación', renovacion(o.suscripcion));
    if (o.equipos) dato('Equipos activados', `${o.usados} de ${o.equipos}`);
    if (o.factura) dato('Factura', [FACTURA[o.factura.estado] || 'En proceso', ...(o.factura.uuid ? [nodo('div', 'mono', o.factura.uuid)] : [])]);
    for (const p of o.suscripcion ? o.suscripcion.renovaciones : []) {
      dato('Pago del ' + fecha(p.creada), [(ESTADO[p.estado] || ['', 'En proceso'])[1], ...(p.factura && p.factura.uuid ? [nodo('div', 'mono', p.factura.uuid)] : [])]);
    }
    caja.append(dl);
    if (o.suscripcion) caja.append(administrar(o));
    if (o.licencias.length) {
      caja.append(nodo('ul', 'equipos', o.licencias.map(l => {
        const [c, t] = equipo(l);
        return nodo('li', '', [nodo('span', '', ['Equipo ', nodo('span', 'mono', l.equipo)]), nodo('span', 'estado ' + c, t)]);
      })));
    } else if (o.codigo_estado === 'vigente') {
      caja.append(nodo('p', 'chico bajo', 'Aún no activas ningún equipo. Tu código de activación está en el correo de la compra.'));
    }
    return caja;
  }

  async function cargar() {
    const d = await pedir('datos');
    if (d.error === 'sin_sesion') return ver('acceso');
    if (d.error) return ver(d.error === 'no_disponible' ? 'cerrada' : 'fallo');
    if (!Array.isArray(d.ordenes)) return ver('fallo');
    $('quien').textContent = d.correo;
    const lista = d.ordenes.map(tarjeta);
    if (!lista.length) {
      lista.push(nodo('div', 'aviso', d.verificado
        ? [nodo('h2', '', 'No hay compras con este correo'), nodo('p', 'bajo', 'Si compraste con otro, agrega la compra con su código de activación.')]
        : [nodo('h2', '', 'Falta confirmar tu correo'), nodo('p', 'bajo', 'Cierra sesión y entra con un código por correo para ver tus compras.')]));
    }
    $('ordenes').replaceChildren(...lista);
    ver('cuenta');
  }

  function formulario(id, ruta, datos, hecho) {
    const f = $(id), error = f.querySelector('.error'), boton = f.querySelector('button');
    f.onsubmit = async e => {
      e.preventDefault();
      boton.disabled = true; error.hidden = true;
      const r = await pedir(ruta, datos(f));
      boton.disabled = false;
      if (r.error === 'sin_sesion') return ver('acceso');
      if (r.error) { error.textContent = texto(r.error); error.hidden = false; return; }
      await hecho(r, f);
    };
  }
  let correo = '';
  function paso(codigo) {
    $('paso-correo').hidden = codigo; $('paso-codigo').hidden = !codigo;
    $('f-codigo').reset(); $('f-codigo').querySelector('.error').hidden = true;
    $(codigo ? 'f-codigo' : 'f-correo').querySelector('input').focus();
  }
  formulario('f-correo', 'correo', f => ({ correo: correo = f.correo.value.trim() }), () => { $('a-correo').textContent = correo; paso(true); });
  formulario('f-codigo', 'codigo', f => ({ correo, codigo: f.codigo.value }), async () => { ver('cargando'); await cargar(); });
  formulario('f-reclamar', 'reclamar', f => ({ codigo: f.codigo.value }), async (r, f) => {
    f.reset(); await cargar();
    $('listo').textContent = r.ya_estaba ? 'Esa compra ya estaba en tu cuenta.' : 'Compra agregada.';
  });
  $('otro-correo').onclick = () => paso(false);
  $('reintentar').onclick = () => { ver('cargando'); cargar(); };
  $('salir').onclick = async () => {
    const r = await pedir('salir', {});
    if (r.ok) location.replace('/cuenta/'); else ver('fallo');
  };

  if (new URLSearchParams(location.search).get('aviso') === 'acceso') {
    $('e-acceso').hidden = false;
    history.replaceState(null, '', '/cuenta/');
  }
  cargar();
})();
