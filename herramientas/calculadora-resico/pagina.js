/* Interfaz de la calculadora RESICO PF (mensual y anual, 2026 y 2027). Logica en resico.js.
   Nada de lo escrito se envia ni se guarda. */
(function () {
  'use strict';
  var R = window.TCResico;
  var form = document.getElementById('f-resico');
  var res = document.getElementById('res-resico');
  if (!R || !form || !res) return;

  var ingresos = document.getElementById('res-ingresos');
  var ingresosPm = document.getElementById('res-ingresos-pm');

  function el(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto !== undefined) n.textContent = texto;
    return n;
  }

  function pintarError(titulo, texto) {
    res.className = 'res bad';
    res.textContent = '';
    res.appendChild(el('h3', '', titulo));
    res.appendChild(el('p', '', texto));
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var r = R.calcular({
      periodo: form.elements.periodo.value,
      anio: form.elements.anio.value,
      ingresos: ingresos.value,
      ingresosPm: ingresosPm.value,
    });

    if (!r.ok) {
      if (r.motivo === 'INGRESOS') pintarError('Escribe los ingresos cobrados del periodo', 'Usa solo números mayores a cero sin IVA, por ejemplo 60,000 o 60000.00.');
      else if (r.motivo === 'INGRESOS_PM') pintarError('Revisa los ingresos cobrados a personas morales', 'Deja este campo vacío si no facturaste a personas morales, o captura un número válido.');
      else if (r.motivo === 'PM_MAYOR_QUE_TOTAL') pintarError('Los ingresos a personas morales no pueden superar el total', 'El monto facturado y cobrado a personas morales debe ser menor o igual a los ingresos totales cobrados.');
      else pintarError('No se pudo calcular', 'Revisa los datos capturados e inténtalo de nuevo.');
      return;
    }

    res.textContent = '';
    if (r.fueraDeTope) {
      res.className = 'res warn';
      res.appendChild(el('span', 'etq', 'Fuera del límite de RESICO PF ' + r.anio));
      res.appendChild(el('p', 'grande', 'Supera ' + R.pesos(r.tope)));
      res.appendChild(el('p', '', 'Los ingresos cobrados de ' + R.pesos(r.ingresos) + ' rebasan el tope legal del régimen para ' + r.anio + ' (' + R.pesos(r.tope) + '). Conforme al artículo 113-E de la LISR, al rebasar este límite el contribuyente deja de tributar en RESICO persona física. Revisa el cambio de régimen con tu contador.'));
      if (window.TCUso) window.TCUso.registrar('calculadora-resico');
      if (window.TCOpinion) window.TCOpinion.mostrar(res, 'calculadora-resico', r.clase);
      if (window.TCCta) window.TCCta.mostrar(res, 'calculadora-resico');
      return;
    }

    res.className = 'res ok';
    var etqPeriodo = r.periodo === 'anual' ? 'Cálculo anual RESICO PF ' + r.anio : 'Pago mensual RESICO PF ' + r.anio;
    res.appendChild(el('span', 'etq', etqPeriodo + ' · tasa ' + r.tasaTxt));
    var cifraPrincipal = r.saldoFavor > 0
      ? R.pesos(r.saldoFavor) + ' a favor estimado'
      : R.pesos(r.isrAPagar) + ' de ISR a pagar';
    res.appendChild(el('p', 'grande', cifraPrincipal));

    var textoCopiar = R.resumenCopiar(r);
    var filaCopiar = el('div', 'acciones');
    var btnCopiar = el('button', 'btn btn-ghost', 'Copiar resumen');
    btnCopiar.type = 'button';
    var estadoCopiar = el('span', 'ayuda', '');
    estadoCopiar.setAttribute('aria-live', 'polite');
    btnCopiar.addEventListener('click', function () {
      var listo = function () { estadoCopiar.textContent = 'Copiado para pegar en WhatsApp o correo.'; };
      var fallo = function () { estadoCopiar.textContent = 'No se pudo copiar desde el navegador.'; };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(textoCopiar).then(listo, fallo);
        return;
      }
      try {
        var ta = document.createElement('textarea');
        ta.value = textoCopiar;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) listo(); else fallo();
      } catch (_err) { fallo(); }
    });
    filaCopiar.appendChild(btnCopiar);
    filaCopiar.appendChild(estadoCopiar);
    res.appendChild(filaCopiar);

    var tabla = document.createElement('table');
    tabla.className = 'tabla';
    var tbody = document.createElement('tbody');
    var filas = [
      ['Ingresos efectivamente cobrados (sin IVA)', R.pesos(r.ingresos)],
      ['Renglón aplicable (hasta ' + R.pesos(r.limiteSuperiorRenglon) + ')', r.tasaTxt],
      ['ISR causado (sin deducciones)', R.pesos(r.isrCausado)],
    ];
    if (r.ingresosPm > 0) {
      filas.push(['Retención ISR 1.25% por personas morales (art. 113-J)', R.pesos(r.retencionPm)]);
      if (r.saldoFavor > 0) filas.push(['Diferencia a favor estimada', R.pesos(r.saldoFavor)]);
      else filas.push(['ISR neto a pagar', R.pesos(r.isrAPagar)]);
    }
    filas.forEach(function (f) {
      var tr = document.createElement('tr');
      var th = document.createElement('th');
      th.scope = 'row';
      th.textContent = f[0];
      var td = document.createElement('td');
      td.textContent = f[1];
      tr.appendChild(th);
      tr.appendChild(td);
      tbody.appendChild(tr);
    });
    tabla.appendChild(tbody);
    res.appendChild(tabla);

    if (r.saldoFavor > 0) {
      res.appendChild(el('p', 'aviso', 'La retención del 1.25% efectuada por personas morales supera tu tasa efectiva de ' + r.tasaTxt + ', por lo que resulta un excedente retenido de ' + R.pesos(r.saldoFavor) + '. Al presentar tu declaración en el portal del SAT los importes se redondean a pesos enteros (CFF art. 20). Confirma con tu contador el acreditamiento o saldo a favor.'));
    } else {
      res.appendChild(el('p', 'aviso', 'En RESICO persona física el ISR se aplica directo sobre el ingreso cobrado sin IVA y sin deducciones. En el portal del SAT las cantidades se redondean a pesos enteros (CFF art. 20). Si tributas como persona moral en RESICO (régimen 626 PM), esta tabla no aplica: paga 30% sobre utilidad en flujo de efectivo.'));
    }

    if (window.TCUso) window.TCUso.registrar('calculadora-resico');
    if (window.TCOpinion) window.TCOpinion.mostrar(res, 'calculadora-resico', r.clase);
    if (window.TCCta) window.TCCta.mostrar(res, 'calculadora-resico');
  });
})();
