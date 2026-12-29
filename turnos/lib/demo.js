'use strict';
// Almacén ficticio para probar la aplicación. Ningún nombre corresponde a personas reales.
const crypto = require('crypto');
module.exports = function demo(nuevoCodigo) {
  const id = () => crypto.randomBytes(5).toString('hex');
  const tipos = [
    { id: 'M', nombre: 'Mañana', inicio: '06:00', fin: '14:00', pausa: 15, color: '#f5bd1f' },
    { id: 'T', nombre: 'Tarde', inicio: '14:00', fin: '22:00', pausa: 15, color: '#e2703a' },
    { id: 'N', nombre: 'Noche', inicio: '22:00', fin: '06:00', pausa: 15, color: '#2f4b9b' },
  ];
  const puestos = [
    { id: 'rec', nombre: 'Recepción', habilidades: ['Carretilla'] },
    { id: 'pick', nombre: 'Picking', habilidades: ['Preparación'] },
    { id: 'exp', nombre: 'Expedición', habilidades: ['Carretilla', 'Carga'] },
  ];
  const cob = (puestoId, tipoId, l, s, d) => ({ puestoId, tipoId, minimo: [l, l, l, l, l, s, d] });
  const cobertura = [
    cob('rec', 'M', 2, 1, 0), cob('rec', 'T', 1, 0, 0),
    cob('pick', 'M', 4, 1, 0), cob('pick', 'T', 4, 0, 0), cob('pick', 'N', 1, 0, 0),
    cob('exp', 'M', 1, 1, 0), cob('exp', 'T', 2, 0, 0), cob('exp', 'N', 1, 0, 0),
  ];
  const C = 'Carretilla', P = 'Preparación', K = 'Carga';
  const gente = [
    ['Ana Ferrer', 40, [C, P, K], 14.2], ['Bruno Salas', 40, [C, K], 13.8], ['Carla Vidal', 40, [P], 12.4],
    ['Dídac Roca', 40, [C, P], 13.1], ['Elena Prieto', 40, [P], 12.4], ['Farid Naciri', 40, [C, P, K], 13.9],
    ['Gemma Pons', 40, [P, K], 12.6], ['Hugo Lara', 40, [C, K], 13.5], ['Irina Popa', 40, [P], 12.4],
    ['Jordi Mas', 40, [C, P, K], 14.6], ['Karim Haddad', 40, [C, K], 13.2], ['Lucía Torres', 40, [P, C], 12.9],
    ['Marc Soler', 40, [C, P, K], 13.6], ['Nuria Costa', 40, [P], 12.4], ['Óscar Gil', 40, [C, K, P], 13.7],
    ['Paula Rey', 24, [P], 12.4], ['Quim Serra', 20, [P, C], 12.9], ['Rosa Blanco', 40, [P, C, K], 13.4],
  ];
  const empleados = gente.map(([nombre, horasSemana, habilidades, costeHora], i) => ({
    id: id(), nombre, email: '', telefono: '', codigo: nuevoCodigo(), horasSemana, habilidades, costeHora, activo: true, menor: false,
    nocheVoluntaria: i === 12, complementarias: i === 15 ? 6 : 0, noDisponible: i === 15 ? Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, ['T', 'N']])) : i === 16 ? Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, ['M']])) : {},
    canales: { email: false, whatsapp: false }, push: null,
  }));
  return { empresa: 'Almacén de prueba', habilidades: [C, P, K], tipos, puestos, cobertura, empleados };
};
