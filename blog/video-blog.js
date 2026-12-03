(function () {
  var bloque = document.querySelector("article .video-demo");
  var resp = document.querySelector("article .respuesta");
  if (!bloque || !resp || !resp.parentNode) return;
  if (resp.nextSibling) {
    resp.parentNode.insertBefore(bloque, resp.nextSibling);
  } else {
    resp.parentNode.appendChild(bloque);
  }
})();
