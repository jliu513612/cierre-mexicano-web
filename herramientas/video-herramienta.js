/* Carga bajo clic para los videos de demostracion de /herramientas/.
   Al abrir la pagina no hace ninguna peticion externa; solo inserta el iframe de
   youtube-nocookie.com cuando la persona pulsa el boton de reproducir. */
(function () {
  var RE_ID = /^[A-Za-z0-9_-]{11}$/;
  function activar(btn) {
    var id = btn.getAttribute('data-yt') || '';
    if (!RE_ID.test(id)) return;
    var marco = document.createElement('div');
    marco.className = 'vdh-iframe-wrap';
    var iframe = document.createElement('iframe');
    iframe.src = 'https://www.youtube-nocookie.com/embed/' + id + '?rel=0&autoplay=1';
    iframe.title = btn.getAttribute('data-titulo') || 'Video de Tax Certeza';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.allowFullscreen = true;
    marco.appendChild(iframe);
    btn.parentNode.replaceChild(marco, btn);
  }
  function init() {
    var botones = document.querySelectorAll('button.vdh-marco[data-yt]');
    for (var i = 0; i < botones.length; i++) {
      (function (b) {
        b.addEventListener('click', function () { activar(b); });
      })(botones[i]);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
