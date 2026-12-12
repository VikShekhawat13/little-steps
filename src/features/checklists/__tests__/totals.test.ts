import { shoppingTotals } from '../repo';

jest.mock('@/db/client', () => ({ getDatabase: () => null }));

it('adds up price times quantity, and counts what has no price', () => {
  expect(
    shoppingTotals([
      { done: 1, quantity: 2, price: 100 },
      { done: 0, quantity: null, price: 50 },
      { done: 1, quantity: 3, price: null },
      { done: 0, quantity: 1, price: 0 },
    ])
  ).toEqual({ planned: 250, bought: 200, unpriced: 1 });
});
