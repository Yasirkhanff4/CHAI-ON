import { randomUUID } from 'node:crypto'

export function order(count = 1) {
  const items = Array.from({length: count}, (_, i) => ({
    productId: 'test-tea-' + i, quantity: 2, sugar: 'less', strength: 'strong',
  }))
  const expectedPrices = items.map((_,i) => 100 + i)
  return {
    requestKey: randomUUID(), details: {
      fullName: 'Demo Guest', phone: '03000000001', building: 'Demo Office',
      floor: '2', officeOrShop: '201', deliveryInstructions: 'Test only',
    },
    paymentMethod: 'COD', items, expectedDelivery: 0, expectedPrices,
    expectedTotal: expectedPrices.reduce((sum, price) => sum + price * 2, 0),
  }
}
