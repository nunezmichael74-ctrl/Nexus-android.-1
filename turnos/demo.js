'use strict';
// Arranca con un almacén ficticio de 18 personas. Datos aparte, en data/demo.
const path = require('path');
process.env.DEMO = '1';
process.env.ADMIN_PIN = process.env.ADMIN_PIN || '123456';
process.env.DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data', 'demo');
const { estado } = require('./server');
console.log(`PIN del panel: ${process.env.ADMIN_PIN}\nCódigos de empleado:`);
for (const e of estado().empleados.slice(0, 4)) console.log(`  ${e.codigo}  ${e.nombre}`);
