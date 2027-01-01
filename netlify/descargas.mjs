// Lo que baja /descargar. Se actualiza en cada version, en el MISMO cambio que el texto de #descargar de index.html.
// La URL nunca sale de la peticion: solo de aqui (no hay redireccion abierta).
export default {
  predeterminado: 'windows',
  archivos: {
    windows: {
      version: '1.0.56.1',
      url: 'https://github.com/jliu513612/taxcerteza-releases/releases/download/v1.0.56.1/TaxCerteza_Setup_1.0.56.1.exe',
    },
    setup: {
      version: '1.0.56.1',
      url: 'https://github.com/jliu513612/taxcerteza-releases/releases/download/v1.0.56.1/TaxCerteza_Setup_1.0.56.1.exe',
    },
    zip: {
      version: '1.0.56.1',
      url: 'https://github.com/jliu513612/taxcerteza-releases/releases/download/v1.0.56.1/TaxCerteza_1.0.56.1.zip',
    },
    host: {
      version: '1.0.56.1',
      url: 'https://github.com/jliu513612/taxcerteza-releases/releases/download/v1.0.56.1/TaxCerteza_Host_Setup_1.0.56.1.exe',
    },
  },
  // La ACTUALIZACION EN UN CLIC del programa: /descargar/actualizacion/<version> (el url_zip del version.json firmado,
  // desde 1.0.50). Lista CERRADA por version: una version que no esta aqui da 404, y el programa cae a la descarga
  // manual. Se AÑADE la version nueva en el MISMO cambio que publica su version.json; las anteriores se quedan, porque
  // un manifiesto firmado de la version N siempre lleva a la N.
  actualizaciones: {
    '1.0.49': 'https://github.com/jliu513612/taxcerteza-releases/releases/download/v1.0.49/TaxCerteza_1.0.49.zip',
    '1.0.50': 'https://github.com/jliu513612/taxcerteza-releases/releases/download/v1.0.50/TaxCerteza_1.0.50.zip',
    '1.0.52': 'https://github.com/jliu513612/taxcerteza-releases/releases/download/v1.0.52/TaxCerteza_1.0.52.zip',
    '1.0.53': 'https://github.com/jliu513612/taxcerteza-releases/releases/download/v1.0.53/TaxCerteza_1.0.53.zip',
    '1.0.54': 'https://github.com/jliu513612/taxcerteza-releases/releases/download/v1.0.54/TaxCerteza_1.0.54.zip',
    '1.0.55': 'https://github.com/jliu513612/taxcerteza-releases/releases/download/v1.0.55/TaxCerteza_1.0.55.zip',
    '1.0.55.1': 'https://github.com/jliu513612/taxcerteza-releases/releases/download/v1.0.55.1/TaxCerteza_1.0.55.1.zip',
    '1.0.55.2': 'https://github.com/jliu513612/taxcerteza-releases/releases/download/v1.0.55.2/TaxCerteza_1.0.55.2.zip',
    '1.0.56': 'https://github.com/jliu513612/taxcerteza-releases/releases/download/v1.0.56/TaxCerteza_1.0.56.zip',
    '1.0.56.1': 'https://github.com/jliu513612/taxcerteza-releases/releases/download/v1.0.56.1/TaxCerteza_1.0.56.1.zip',
  },
};
