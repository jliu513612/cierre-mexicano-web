/* Interfaz de la calculadora de actualizacion y recargos SAT (CFF arts. 17-A y 21).
   Sin texto por innerHTML, sin envio de datos del usuario. */
(function () {
  'use strict';
  var form = document.getElementById('f-recargos');
  var res = document.getElementById('res-recargos');
  if (!form || !res || !window.TCRecargos) return;

  var calc = window.TCRecargos;
  var elMonto = document.getElementById('rec-monto');
  var elDebio = document.getElementById('rec-debio');
  var elPago = document.getElementById('rec-pago');

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt !== undefined) n.textContent = txt;
    return n;
  }

  function pintarError(titulo, detalle) {
    res.innerHTML = '';
    res.className = 'res mal';
    res.appendChild(el('p', 'res-t', titulo));
    res.appendChild(el('p', 'res-m', detalle));
  }

  function fila(dl, clave, valor) {
    dl.appendChild(el('dt', '', clave));
    dl.appendChild(el('dd', '', valor));
  }

  function mostrar(r) {
    res.innerHTML = '';
    if (!r.ok) {
      if (r.motivo === 'MONTO') pintarError('Revisa el importe omitido', 'Escribe una cantidad mayor a cero en pesos mexicanos.');
      else if (r.motivo === 'FECHA_DEBIO') pintarError('Revisa la fecha límite', 'Selecciona una fecha válida en que correspondía pagar la contribución.');
      else if (r.motivo === 'FECHA_PAGO') pintarError('Revisa la fecha de pago', 'Selecciona una fecha válida en que se realiza el pago.');
      else if (r.motivo === 'SIN_INPC_ORIGEN') pintarError('INPC anterior al rango cargado', 'Falta el INPC de ' + r.mesFaltante + '. Esta calculadora cubre índices oficiales desde enero de 2018.');
      else if (r.motivo === 'SIN_INPC_DESTINO') pintarError('INPC aún no disponible', 'El cálculo requiere el INPC de ' + r.mesFaltante + ' y el último índice oficial cargado es ' + r.ultimoDisponible + '. No se estima un índice futuro.');
      else if (r.motivo === 'SIN_TASA_ANIO') pintarError('Ejercicio sin tasa oficial de recargos', 'No hay tasa de recargos de la Ley de Ingresos cargada para ' + r.anioFaltante + ' (la cobertura es de 2018 a 2027).');
      else pintarError('No se pudo calcular', 'Verifica los datos capturados e intenta de nuevo.');
      return;
    }

    if (r.sinAtraso) {
      res.className = 'res ok';
      res.appendChild(el('p', 'res-t', 'Pago en tiempo: sin actualización ni recargos'));
      res.appendChild(el('p', 'res-m', 'La fecha de pago (' + r.fechaPago + ') es igual o anterior a la fecha límite (' + r.fechaDebio + '). Total a pagar: ' + calc.pesos(r.total) + '.'));
    } else {
      res.className = 'res ok';
      res.appendChild(el('p', 'res-t', 'Total a pagar estimado: ' + calc.pesos(r.total)));
      res.appendChild(el('p', 'res-m', 'Incluye ' + calc.pesos(r.actualizacion) + ' de actualización (factor ' + r.factor + ') y ' + calc.pesos(r.recargos) + ' de recargos (' + r.mesesMora + ' ' + (r.mesesMora === 1 ? 'mes o fracción' : 'meses o fracción') + ', tasa ' + r.tasaAcumuladaTxt + ').'));

      var dl = el('dl', 'kv');
      fila(dl, 'Contribución omitida o diferencia', calc.pesos(r.monto));
      fila(dl, 'Factor de actualización (CFF art. 17-A)', r.factor);
      if (r.inpc) {
        fila(dl, 'INPC usado (destino / origen)', r.inpc.inpcDestino + ' (' + r.inpc.mesDestinoUsado + ') / ' + r.inpc.inpcOrigen + ' (' + r.inpc.mesOrigen + ')');
      } else if (r.mismoMes) {
        fila(dl, 'Regla de actualización', 'Mismo mes calendario: sin actualización por fracciones de mes (factor 1.0000)');
      }
      fila(dl, 'Actualización', calc.pesos(r.actualizacion) + '  (enteros SAT: ' + calc.pesosEnteros(r.actualizacionEntero) + ')');
      fila(dl, 'Monto actualizado (base de recargos)', calc.pesos(r.montoActualizado));
      var textoDesglose = r.desgloseAnios.map(function (d) {
        return d.anio + ': ' + d.meses + ' × ' + d.tasaMensualTxt + ' = ' + d.subtotalTxt;
      }).join(' · ');
      fila(dl, 'Recargos por mora (CFF art. 21)', calc.pesos(r.recargos) + '  (' + textoDesglose + ')');
      fila(dl, 'Total exacto / en pesos enteros (CFF art. 20)', calc.pesos(r.total) + ' / ' + calc.pesosEnteros(r.totalEntero));
      res.appendChild(dl);

      if (r.inpc && r.inpc.sustituido) {
        res.appendChild(el('p', 'aviso', 'Nota INPC (CFF art. 17-A, segundo párrafo): en la fecha de pago (' + r.fechaPago + ') todavía no estaba publicado el INPC de ' + r.inpc.mesDestinoPedido + ', así que se aplicó el último índice mensual publicado (' + r.inpc.mesDestinoUsado + ': ' + r.inpc.inpcDestino + ').'));
      }
      if (r.pisoUno) {
        res.appendChild(el('p', 'aviso', 'El cociente de INPC resultó menor a 1. Conforme al artículo 17-A del CFF el factor se fija en 1.0000 (no se actualiza a la baja).'));
      }
      if (r.superaCincoAnios) {
        res.appendChild(el('p', 'aviso', 'El atraso supera 60 meses. El artículo 21 del CFF establece un límite general de cinco años para los recargos; conviene revisar el cómputo y la prescripción con tu contador.'));
      }
    }

    var acc = el('div', 'acciones');
    var btnCopiar = el('button', 'btn-sec', 'Copiar resultado');
    btnCopiar.type = 'button';
    btnCopiar.addEventListener('click', function () {
      var txt = calc.resumenCopiar(r);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () { btnCopiar.textContent = 'Resultado copiado'; }, function () {});
      }
    });
    acc.appendChild(btnCopiar);
    res.appendChild(acc);

    if (window.TCUso) window.TCUso.registrar('actualizacion-y-recargos');
    if (window.TCOpinion) window.TCOpinion.mostrar(res, 'actualizacion-y-recargos', r.clase);
    if (window.TCCta) window.TCCta.mostrar(res, 'actualizacion-y-recargos');
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var r = calc.calcular({
      monto: elMonto ? elMonto.value : '',
      fechaDebio: elDebio ? elDebio.value : '',
      fechaPago: elPago ? elPago.value : ''
    });
    mostrar(r);
  });
})();
