// Las tablas anchas se desplazan de lado en el telefono: con tabIndex tambien se pueden recorrer con el teclado.
import React from 'react';
import Original from '@theme-original/MDXComponents';

export default { ...Original, table: (props) => <table tabIndex={0} {...props} /> };
