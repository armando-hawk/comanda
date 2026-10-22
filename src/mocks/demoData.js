export const demoData = {
  products: [
    { id: 'product-burger', name: 'Hamburguesa de la casa', category: 'Hamburguesas', price: 145, available: true, description: 'Carne, pan brioche, lechuga y salsa de la casa', color: '#eef2ff' },
    { id: 'product-tacos', name: 'Tacos de pollo', category: 'Tacos', price: 115, available: true, description: 'Tres tacos con pollo marinado y cebolla', color: '#fff7ed' },
    { id: 'product-limonada', name: 'Limonada fresca', category: 'Bebidas', price: 48, available: true, description: 'Limonada natural de 500 ml', color: '#fefce8' },
    { id: 'product-agua', name: 'Agua embotellada', category: 'Bebidas', price: 28, available: true, description: 'Agua purificada de 600 ml', color: '#ecfeff' },
    { id: 'product-papas', name: 'Papas sazonadas', category: 'Acompañamientos', price: 65, available: true, description: 'Papas crujientes con especias', color: '#fff7ed' },
  ],
  ingredients: [
    { id: 'item-carne', name: 'Carne molida', type: 'Ingrediente', unit: 'g', stock: 8200, minStock: 3000 },
    { id: 'item-pan', name: 'Pan brioche', type: 'Ingrediente', unit: 'pieza', stock: 28, minStock: 12 },
    { id: 'item-lechuga', name: 'Lechuga', type: 'Ingrediente', unit: 'g', stock: 2500, minStock: 1000 },
    { id: 'item-pollo', name: 'Pollo marinado', type: 'Ingrediente', unit: 'g', stock: 4200, minStock: 1500 },
    { id: 'item-tortilla', name: 'Tortilla de maíz', type: 'Ingrediente', unit: 'pieza', stock: 68, minStock: 30 },
    { id: 'item-limon', name: 'Limón', type: 'Ingrediente', unit: 'g', stock: 1800, minStock: 700 },
    { id: 'item-agua', name: 'Agua purificada', type: 'Suministro', unit: 'ml', stock: 9000, minStock: 3000 },
    { id: 'item-empaque', name: 'Empaque para llevar', type: 'Suministro', unit: 'pieza', stock: 16, minStock: 20 },
    { id: 'item-vaso', name: 'Vaso 500 ml', type: 'Suministro', unit: 'pieza', stock: 42, minStock: 20 },
    { id: 'item-papa', name: 'Papa', type: 'Ingrediente', unit: 'g', stock: 6200, minStock: 1800 },
  ],
  recipes: {
    'product-burger': [
      { itemId: 'item-carne', quantity: 180, unit: 'g' },
      { itemId: 'item-pan', quantity: 1, unit: 'pieza' },
      { itemId: 'item-lechuga', quantity: 20, unit: 'g' },
      { itemId: 'item-empaque', quantity: 1, unit: 'pieza' },
    ],
    'product-tacos': [
      { itemId: 'item-pollo', quantity: 150, unit: 'g' },
      { itemId: 'item-tortilla', quantity: 3, unit: 'pieza' },
      { itemId: 'item-empaque', quantity: 1, unit: 'pieza' },
    ],
    'product-limonada': [
      { itemId: 'item-limon', quantity: 80, unit: 'g' },
      { itemId: 'item-agua', quantity: 450, unit: 'ml' },
      { itemId: 'item-vaso', quantity: 1, unit: 'pieza' },
    ],
    'product-agua': [{ itemId: 'item-agua', quantity: 600, unit: 'ml' }, { itemId: 'item-vaso', quantity: 1, unit: 'pieza' }],
    'product-papas': [{ itemId: 'item-papa', quantity: 180, unit: 'g' }, { itemId: 'item-empaque', quantity: 1, unit: 'pieza' }],
  },
  orders: [
    { id: 'order-1001', number: '1001', items: [{ productId: 'product-burger', name: 'Hamburguesa de la casa', quantity: 1, price: 145 }], notes: 'Sin cebolla, por favor', status: 'en_preparacion', paymentStatus: 'pendiente', consumptionApplied: true, createdAt: '2026-10-22T14:15:00.000Z' },
    { id: 'order-1000', number: '1000', items: [{ productId: 'product-tacos', name: 'Tacos de pollo', quantity: 2, price: 115 }, { productId: 'product-limonada', name: 'Limonada fresca', quantity: 1, price: 48 }], notes: '', status: 'cerrado', paymentStatus: 'pagado', paymentMethod: 'Tarjeta', consumptionApplied: true, createdAt: '2026-10-22T13:42:00.000Z' },
  ],
  movements: [
    { id: 'movement-seed-1', itemId: 'item-carne', type: 'salida', quantity: 1800, unit: 'g', reason: 'Consumo de órdenes anteriores', createdAt: '2026-10-22T12:30:00.000Z' },
    { id: 'movement-seed-2', itemId: 'item-empaque', type: 'salida', quantity: 14, unit: 'pieza', reason: 'Consumo de órdenes anteriores', createdAt: '2026-10-22T12:30:00.000Z' },
    { id: 'movement-seed-3', itemId: 'item-pollo', type: 'entrada', quantity: 2000, unit: 'g', reason: 'Compra de proveedor local', createdAt: '2026-10-22T09:00:00.000Z' },
  ],
  users: [
    { id: 'user-1', name: 'Mariana López', email: 'mariana@comanda.demo', profile: 'Administrador', status: 'Activo' },
    { id: 'user-2', name: 'Diego Ramírez', email: 'diego@comanda.demo', profile: 'Cajero', status: 'Activo' },
  ],
}
