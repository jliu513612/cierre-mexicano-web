/* Interfaz de la calculadora de aguinaldo. Logica en aguinaldo.js y UMA vigente en ../valor-uma/uma-datos.js.
   Nada de lo escrito se envia ni se guarda. */
(function () {
  'use strict';
  var A = window.TCAguinaldo, U = window.TCUmaDatos;
  var form = document.getElementById('f-aguinaldo');
  var res = document.getElementById('res-aguinaldo');
  if (!A || !U || !form || !res) return;

  var ult = U.valores[U.valores.length - 1];
  var umaDiaria = Number(ult.diario);
  var anio = ult.anio;
  var salario = document.getElementById('ag-salario');
  var lSalario = document.getElementById('l-ag-salario');
  var diasAg = document.getElementById('ag-dias');
  var diasTrab = document.getElementById('ag-trabajados');

  function el(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto !== undefined) n.textContent = texto;
    return n;
  }

  function tipoSalario() { return form.elements.tipoSalario.value; }

  form.addEventListener('change', function (e) {
    if (e.target.name !== 'tipoSalario') return;
    var diario = tipoSalario() === 'diario';
    lSalario.textContent = diario ? 'Salario diario (pesos)' : 'Salario mensual bruto (pesos)';
    salario.placeholder = diario ? '500.00' : '15,000.00';
  });

  function pintarError(titulo, texto) {
    res.className = 'res bad';
    res.textContent = '';
    res.appendChild(el('h3', '', titulo));
    res.appendChild(el('p', '', texto));
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var r = A.calcular({
      tipoSalario: tipoSalario(),
      salario: salario.value,
      diasAguinaldo: diasAg.value,
      diasTrabajados: diasTrab.value,
      diasAnio: 365,
    }, umaDiaria);

    if (!r.ok) {
      if (r.motivo === 'SALARIO') pintarError('Escribe un salario válido', 'Usa solo números mayores a cero, por ejemplo 15,000 o 500.00.');
      else if (r.motivo === 'DIAS_AGUINALDO') pintarError('Revisa los días de aguinaldo', 'El mínimo legal en México es 15 días (puedes capturar un número mayor si la prestación es superior).');
      else if (r.motivo === 'DIAS_TRABAJADOS') pintarError('Revisa los días trabajados en el año', 'Captura un valor entre 1 y 365 días.');
      else pintarError('No se pudo calcular', 'Revisa los datos capturados e inténtalo de nuevo.');
      return;
    }

    res.className = 'res ok';
    res.textContent = '';
    res.appendChild(el('span', 'etq', r.proporcional ? 'Aguinaldo proporcional ' + anio : 'Aguinaldo anual ' + anio));
    res.appendChild(el('p', 'grande', A.pesos(r.bruto) + ' brutos'));

    var textoCopiar = A.resumenCopiar(r, anio);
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
      ['Salario diario base' + (r.tipoSalario === 'mensual' ? ' (mensual entre 30)' : ''), A.pesos(r.salarioDiario)],
      ['Días de aguinaldo considerados', String(r.diasAguinaldo) + (r.diasAguinaldo < 15 ? ' (menor al mínimo de 15 días de ley)' : ' días')],
      ['Tiempo trabajado en el año', r.diasTrabajados + ' de ' + r.diasAnio + ' días'],
      ['Aguinaldo bruto', A.pesos(r.bruto)],
      ['Parte exenta de ISR (hasta 30 UMA de ' + anio + ': ' + A.pesos(r.topeExento) + ')', A.pesos(r.exento)],
      ['Excedente gravado para ISR', A.pesos(r.gravado)],
    ];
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

    if (r.gravado > 0) {
      res.appendChild(el('p', 'aviso', 'El excedente de ' + A.pesos(r.gravado) + ' queda gravado para ISR conforme al artículo 93, fracción XV de la Ley del ISR. El monto exacto de retención depende del ingreso mensual y del método aplicado en nómina (artículo 96 de la LISR o artículo 174 del Reglamento). Revisa con tu contador qué procedimiento aplica.'));
    } else {
      res.appendChild(el('p', 'aviso', 'El monto bruto no supera el tope exento de 30 veces la UMA diaria (' + A.pesos(r.topeExento) + ' en ' + anio + '), siempre que la gratificación se otorgue en forma general. Confirma con tu contador si existen otras gratificaciones en el año.'));
    }
    var hoyMx = new Date(Date.now() - 6 * 3600000).toISOString().slice(0, 10);
    if (ult.hasta && hoyMx > ult.hasta) {
      res.appendChild(el('p', 'aviso', 'La UMA cargada (' + anio + ') rigió hasta el ' + ult.hasta + '. Confirma la UMA publicada en el DOF para el ejercicio en curso antes de timbrar la nómina.'));
    }

    if (window.TCUso) window.TCUso.registrar('aguinaldo');
    if (window.TCOpinion) window.TCOpinion.mostrar(res, 'aguinaldo', r.clase);
    if (window.TCCta) window.TCCta.mostrar(res, 'aguinaldo');
  });
})();
