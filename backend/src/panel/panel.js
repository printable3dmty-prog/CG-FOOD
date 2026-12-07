'use strict';
// Panel de administración de CG Food. Todo el contenido se pinta con textContent (nunca innerHTML con datos).
(function () {
  const $ = (id) => document.getElementById(id);
  const CLAVE = 'cgfood-panel-token';
  let tabActual = 'imagenes';
  const urlsBlob = [];

  // ===== Utilidades =====
  function el(tag, props, ...hijos) {
    const n = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === 'class') n.className = v;
        else if (k === 'text') n.textContent = v;
        else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
        else n.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const h of hijos) if (h != null && h !== false) n.append(h);
    return n;
  }
  const dinero = (n) => '$' + Number(n).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fecha = (ms) => new Date(ms).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
  function hace(ms) {
    const h = (Date.now() - ms) / 3600000;
    if (h < 1) return `hace ${Math.max(1, Math.round(h * 60))} min`;
    if (h < 48) return `hace ${Math.floor(h)} h`;
    return `hace ${Math.floor(h / 24)} días`;
  }
  function toast(texto) {
    const t = el('div', { class: 'toast', role: 'status', text: texto });
    document.body.append(t);
    setTimeout(() => t.remove(), 2600);
  }

  // ===== Sesión =====
  const token = () => sessionStorage.getItem(CLAVE);
  function salir() {
    sessionStorage.removeItem(CLAVE);
    mostrarLogin();
  }
  async function api(ruta, opciones = {}) {
    const res = await fetch(ruta, {
      ...opciones,
      headers: { ...(opciones.body ? { 'Content-Type': 'application/json' } : {}), Authorization: 'Bearer ' + token() },
    });
    if (res.status === 401 || res.status === 403) {
      salir();
      throw new Error('La sesión expiró. Vuelve a entrar.');
    }
    if (opciones.blob) {
      if (!res.ok) throw new Error('No se pudo cargar la imagen.');
      return res.blob();
    }
    const datos = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(datos.error || 'Error ' + res.status);
    return datos;
  }

  function mostrarLogin() {
    $('app').hidden = true;
    $('login').hidden = false;
    $('password').value = '';
    $('password').focus();
  }

  $('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('login-error').textContent = '';
    const boton = e.target.querySelector('button');
    boton.disabled = true;
    try {
      const res = await fetch('/panel/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: $('password').value }),
      });
      const datos = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(datos.error || 'No se pudo entrar.');
      sessionStorage.setItem(CLAVE, datos.token);
      iniciar();
    } catch (err) {
      $('login-error').textContent = err.message;
    } finally {
      boton.disabled = false;
    }
  });
  $('salir').addEventListener('click', salir);

  // ===== Pestañas =====
  document.querySelectorAll('#tabs button').forEach((b) =>
    b.addEventListener('click', () => {
      tabActual = b.dataset.tab;
      pintar();
    })
  );

  async function resumen() {
    try {
      const r = await api('/admin/resumen');
      for (const k of ['imagenes', 'negocios', 'liquidaciones', 'reembolsos']) $('n-' + k).textContent = r[k] > 0 ? r[k] : '';
      const aviso = $('aviso');
      if (r.imagenMasViejaEn && Date.now() - r.imagenMasViejaEn > 24 * 3600000) {
        aviso.hidden = false;
        aviso.textContent = `Hay imágenes esperando desde ${hace(r.imagenMasViejaEn)}. Prometimos revisarlas en 24–48 h.`;
      } else aviso.hidden = true;
    } catch (_) {}
  }

  async function pintar() {
    document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tabActual)));
    while (urlsBlob.length) URL.revokeObjectURL(urlsBlob.pop());
    const cont = $('contenido');
    cont.replaceChildren(el('p', { class: 'vacio', text: 'Cargando…' }));
    resumen();
    try {
      const vista = { imagenes: vistaImagenes, negocios: vistaNegocios, liquidaciones: vistaLiquidaciones, reembolsos: vistaReembolsos }[tabActual];
      cont.replaceChildren(await vista());
    } catch (err) {
      cont.replaceChildren(el('p', { class: 'vacio error', text: err.message }));
    }
  }

  function zoom(src) {
    const capa = el('div', { class: 'zoom', onclick: () => capa.remove() }, el('img', { src, alt: '' }));
    document.body.append(capa);
  }

  // ===== Imágenes =====
  const MOTIVOS_IMAGEN = ['La foto no muestra el producto', 'Imagen borrosa o muy oscura', 'Contenido no permitido', 'Tiene datos personales o de contacto', 'No corresponde al negocio'];

  async function vistaImagenes() {
    const { imagenes } = await api('/admin/imagenes');
    if (imagenes.length === 0) return el('p', { class: 'vacio', text: '✅ No hay imágenes pendientes de revisión.' });
    const grid = el('div', { class: 'grid' });
    for (const img of imagenes) grid.append(tarjetaImagen(img));
    return el('div', null, el('p', { class: 'muted', text: 'Las más viejas primero. Al aprobar, la imagen se publica en la app y se avisa al vendedor.' }), grid);
  }

  function tarjetaImagen(img) {
    const horas = (Date.now() - img.enviadaEn) / 3600000;
    const foto = el('img', { class: 'foto' + (img.tipo === 'banner' ? ' banner' : ''), alt: 'Imagen enviada' });
    api(`/admin/imagenes/${img.id}/archivo`, { blob: true })
      .then((b) => {
        const u = URL.createObjectURL(b);
        urlsBlob.push(u);
        foto.src = u;
        foto.addEventListener('click', () => zoom(u));
      })
      .catch(() => (foto.alt = 'No se pudo cargar'));

    const motivo = el('input', { placeholder: 'Motivo del rechazo (lo verá el vendedor)', maxlength: '200' });
    const chips = el('div', { class: 'chips' }, ...MOTIVOS_IMAGEN.map((m) => el('button', { type: 'button', text: m, onclick: () => (motivo.value = m) })));
    const rechazo = el('div', { class: 'rechazo', hidden: true }, chips, motivo,
      el('div', { class: 'acciones' },
        el('button', { class: 'btn', text: 'Cancelar', onclick: () => (rechazo.hidden = true) }),
        el('button', { class: 'btn danger', text: 'Confirmar rechazo', onclick: (e) => decidir(e.target, 'rechazada', motivo.value.trim()) })
      )
    );

    const tarjeta = el('article', { class: 'card img-card' },
      foto,
      el('div', null,
        el('span', { class: 'tag', text: img.tipo === 'banner' ? 'Banner' : 'Foto de producto' }),
        el('span', { class: 'tag' + (horas >= 48 ? ' tarde' : ''), text: (horas >= 48 ? '⚠ ' : '') + hace(img.enviadaEn) }),
        img.rechazadasAntes > 0 ? el('span', { class: 'tag tarde', text: `${img.rechazadasAntes} rechazada(s) antes` }) : null
      ),
      el('h3', { text: img.tipo === 'banner' ? img.vendorNombre : img.productoNombre || 'Producto' }),
      img.tipo === 'producto' ? el('div', { class: 'dato' }, el('b', { text: 'Negocio: ' }), img.vendorNombre) : null,
      img.productoPrecio != null ? el('div', { class: 'dato' }, el('b', { text: 'Precio: ' }), dinero(img.productoPrecio)) : null,
      img.productoDescripcion ? el('div', { class: 'dato muted', text: img.productoDescripcion }) : null,
      el('div', { class: 'acciones' },
        el('button', { class: 'btn primary', text: 'Aprobar', onclick: (e) => decidir(e.target, 'aprobada') }),
        el('button', { class: 'btn danger', text: 'Rechazar', onclick: () => { rechazo.hidden = false; motivo.focus(); } })
      ),
      rechazo
    );

    async function decidir(boton, estado, mot) {
      if (estado === 'rechazada' && !mot) return toast('Escribe o elige el motivo.');
      boton.disabled = true;
      try {
        await api(`/admin/imagenes/${img.id}`, { method: 'PATCH', body: JSON.stringify({ estado, motivo: mot || undefined }) });
        toast(estado === 'aprobada' ? 'Imagen aprobada y publicada.' : 'Imagen rechazada. Se avisó al vendedor.');
        tarjeta.remove();
        resumen();
      } catch (err) {
        toast(err.message);
        boton.disabled = false;
      }
    }
    return tarjeta;
  }

  // ===== Negocios =====
  let estadoNegocios = 'pendiente';
  async function vistaNegocios() {
    const sel = el('select', { 'aria-label': 'Estado' },
      ...[['pendiente', 'Pendientes'], ['aprobado', 'Aprobados'], ['rechazado', 'Rechazados']].map(([v, t]) => el('option', { value: v, text: t, selected: v === estadoNegocios }))
    );
    sel.addEventListener('change', () => { estadoNegocios = sel.value; pintar(); });
    const { vendors } = await api('/admin/vendors?estado=' + estadoNegocios);
    const lista = el('div', { class: 'lista' });
    if (vendors.length === 0) lista.append(el('p', { class: 'vacio', text: 'No hay negocios en esta lista.' }));
    for (const v of vendors) lista.append(tarjetaNegocio(v));
    return el('div', null, el('div', { class: 'barra' }, sel), lista);
  }

  function tarjetaNegocio(v) {
    const motivo = el('input', { placeholder: 'Motivo del rechazo', maxlength: '300' });
    const rechazo = el('div', { class: 'rechazo', hidden: true }, motivo,
      el('div', { class: 'acciones' },
        el('button', { class: 'btn', text: 'Cancelar', onclick: () => (rechazo.hidden = true) }),
        el('button', { class: 'btn danger', text: 'Confirmar rechazo', onclick: (e) => revisar(e.target, 'rechazado', motivo.value.trim()) })
      )
    );
    const tarjeta = el('article', { class: 'card fila' },
      el('h3', { text: `${v.emoji || ''} ${v.nombre}`.trim() }),
      el('div', { class: 'dato' }, el('b', { text: 'Dueño: ' }), `${v.ownerNombre || '—'} · ${v.ownerCorreo || '—'}`),
      el('div', { class: 'dato' }, el('b', { text: 'Tipo: ' }), `${v.tipo || '—'} · ${v.categoria || '—'}`),
      el('div', { class: 'dato' }, el('b', { text: 'Ubicación: ' }), v.ubicacion || '—'),
      el('div', { class: 'dato' }, el('b', { text: 'RFC: ' }), v.rfc || '—', '   ', el('b', { text: 'CLABE: ' }), v.clabe || '—', '   ', el('b', { text: 'Titular: ' }), v.titularCuenta || '—'),
      el('div', { class: 'dato' }, el('b', { text: 'Aceptó responsabilidad: ' }), v.responsabilidadAceptada ? 'Sí' : 'No'),
      v.solicitadoEn ? el('div', { class: 'dato muted', text: 'Solicitado ' + fecha(v.solicitadoEn) }) : null,
      v.motivoRechazo ? el('div', { class: 'dato' }, el('b', { text: 'Motivo de rechazo: ' }), v.motivoRechazo) : null,
      el('div', { class: 'acciones' },
        v.estadoAprobacion !== 'aprobado' ? el('button', { class: 'btn primary', text: 'Aprobar', onclick: (e) => revisar(e.target, 'aprobado') }) : null,
        v.estadoAprobacion !== 'rechazado' ? el('button', { class: 'btn danger', text: 'Rechazar', onclick: () => { rechazo.hidden = false; motivo.focus(); } }) : null
      ),
      rechazo
    );
    async function revisar(boton, estado, mot) {
      if (estado === 'rechazado' && !mot) return toast('Escribe el motivo.');
      boton.disabled = true;
      try {
        await api(`/admin/vendors/${v.id}/revision`, { method: 'PATCH', body: JSON.stringify({ estado, motivo: mot || undefined }) });
        toast(estado === 'aprobado' ? 'Negocio aprobado.' : 'Negocio rechazado.');
        tarjeta.remove();
        resumen();
      } catch (err) {
        toast(err.message);
        boton.disabled = false;
      }
    }
    return tarjeta;
  }

  // ===== Liquidaciones =====
  let estadoLiq = 'pendiente';
  async function vistaLiquidaciones() {
    const sel = el('select', { 'aria-label': 'Estado' },
      ...[['pendiente', 'Por pagar'], ['pagada', 'Pagadas'], ['fallida', 'Fallidas']].map(([v, t]) => el('option', { value: v, text: t, selected: v === estadoLiq }))
    );
    sel.addEventListener('change', () => { estadoLiq = sel.value; pintar(); });
    const generar = el('button', { class: 'btn', text: 'Generar liquidaciones ahora', onclick: async () => {
      generar.disabled = true;
      try { const r = await api('/admin/liquidaciones/generar', { method: 'POST' }); toast(`Se generaron ${r.creadas}.`); pintar(); }
      catch (err) { toast(err.message); generar.disabled = false; }
    } });
    const { liquidaciones } = await api('/admin/liquidaciones?estado=' + estadoLiq);
    const lista = el('div', { class: 'lista' });
    if (liquidaciones.length === 0) lista.append(el('p', { class: 'vacio', text: 'No hay liquidaciones en esta lista.' }));
    for (const l of liquidaciones) lista.append(tarjetaLiquidacion(l));
    return el('div', null, el('div', { class: 'barra' }, sel, generar), lista);
  }

  function tarjetaLiquidacion(l) {
    const ref = el('input', { placeholder: 'Clave de rastreo / referencia', maxlength: '100' });
    const tarjeta = el('article', { class: 'card fila' },
      el('h3', { text: `${l.vendorNombre} · ${dinero(l.monto)}` }),
      el('div', { class: 'dato' }, el('b', { text: 'CLABE: ' }), l.clabe || '—', '   ', el('b', { text: 'Titular: ' }), l.titular || '—'),
      el('div', { class: 'dato' }, el('b', { text: 'Correo: ' }), l.ownerCorreo || '—', '   ', el('b', { text: 'Pedidos: ' }), String(l.pedidos)),
      el('div', { class: 'dato muted', text: 'Creada ' + fecha(l.creadaEn) + (l.referencia ? ' · Ref. ' + l.referencia : '') }),
      l.estado === 'pendiente'
        ? el('div', { class: 'acciones' }, ref,
            el('button', { class: 'btn primary', text: 'Marcar pagada', onclick: (e) => marcar(e.target, 'pagada') }),
            el('button', { class: 'btn danger', text: 'Transferencia fallida', onclick: (e) => marcar(e.target, 'fallida') })
          )
        : null
    );
    async function marcar(boton, estado) {
      if (estado === 'pagada' && !ref.value.trim()) return toast('Escribe la clave de rastreo.');
      if (estado === 'fallida' && !confirm('¿Marcar como fallida? Los pedidos regresan al saldo del vendedor.')) return;
      boton.disabled = true;
      try {
        await api(`/admin/liquidaciones/${l.id}`, { method: 'PATCH', body: JSON.stringify({ estado, referencia: ref.value.trim() || undefined }) });
        toast('Listo.');
        tarjeta.remove();
        resumen();
      } catch (err) {
        toast(err.message);
        boton.disabled = false;
      }
    }
    return tarjeta;
  }

  // ===== Reembolsos =====
  async function vistaReembolsos() {
    const { reembolsos } = await api('/admin/reembolsos');
    const lista = el('div', { class: 'lista' });
    if (reembolsos.length === 0) lista.append(el('p', { class: 'vacio', text: '✅ No hay reembolsos pendientes.' }));
    for (const r of reembolsos) {
      const tarjeta = el('article', { class: 'card fila' },
        el('h3', { text: `${dinero(r.total)} · ${r.vendorNombre}` }),
        el('div', { class: 'dato' }, el('b', { text: 'Comprador: ' }), `${r.buyerNombre} · ${r.buyerCorreo}`),
        el('div', { class: 'dato' }, el('b', { text: 'Pago Mercado Pago: ' }), r.mpPaymentId || '—'),
        el('div', { class: 'dato muted', text: 'Pedido del ' + fecha(r.creadoEn) }),
        el('div', { class: 'acciones' }, el('button', { class: 'btn primary', text: 'Ya lo reembolsé en Mercado Pago', onclick: async (e) => {
          e.target.disabled = true;
          try { await api(`/admin/reembolsos/${r.orderId}`, { method: 'PATCH' }); toast('Marcado como reembolsado.'); tarjeta.remove(); resumen(); }
          catch (err) { toast(err.message); e.target.disabled = false; }
        } }))
      );
      lista.append(tarjeta);
    }
    return lista;
  }

  // ===== Arranque =====
  function iniciar() {
    $('login').hidden = true;
    $('app').hidden = false;
    pintar();
  }
  if (token()) iniciar();
  else mostrarLogin();
  // Refresca los contadores cada minuto.
  setInterval(() => { if (token()) resumen(); }, 60000);
})();
