import { centerSquare } from './profilePicture';

describe('centerSquare', () => {
  it('cuts the middle out of wide and tall pictures', () => {
    expect(centerSquare(400, 300)).toEqual({ x: 50, y: 0, side: 300 });
    expect(centerSquare(300, 400)).toEqual({ x: 0, y: 50, side: 300 });
  });
});
