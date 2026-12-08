import { colorEs, colorFor, partLabel } from './bloques-labels';
import { clockLong, wheelTicks } from './bloques.page';

describe('bloques: nombres de las piezas', () => {
  it('tipo y medida desde la descripción de LDraw', () => {
    expect(partLabel('Plate  2 x  4')).toEqual({ name: 'Placa', size: '2×4' });
    expect(partLabel('Brick  1 x  2 with Hole')).toEqual({ name: 'Ladrillo', size: '1×2' });
    expect(partLabel('Slope Brick 45  2 x  2')).toEqual({ name: 'Pendiente', size: '2×2' });
    expect(partLabel('~Tile  1 x  3 with Groove')).toEqual({ name: 'Loseta', size: '1×3' });
    expect(partLabel('Minifig Torch')).toEqual({ name: 'Linterna', size: '' });
    expect(partLabel('')).toEqual({ name: 'Pieza', size: '' });
  });

  it('colores del LDConfig en español', () => {
    expect(colorEs('Blue')).toBe('azul');
    expect(colorEs('Dark_Bluish_Grey')).toBe('gris oscuro');
    expect(colorEs('Light_Bluish_Grey')).toBe('gris claro');
    expect(colorEs('Trans_Clear')).toBe('transparente');
    expect(colorEs('Trans_Red')).toBe('rojo translúcido');
    expect(colorFor('Placa', 'rojo oscuro')).toBe('roja oscura');
    expect(colorFor('Ladrillo', 'blanco')).toBe('blanco');
  });
});

describe('bloques: rueda de giro y cronómetro', () => {
  it('la marca amarilla está en el centro solo cuando la pieza está en su sentido', () => {
    expect(wheelTicks(0).find((t) => t.kind === 'fit')!.x).toBe(115);
    // Girada −30°: la marca buena queda 32 px a la derecha (16 px cada 15°).
    expect(wheelTicks(-30).find((t) => t.kind === 'fit')!.x).toBe(147);
    // Muy girada: la marca se sale de la rueda.
    expect(wheelTicks(150).some((t) => t.kind === 'fit')).toBeFalse();
  });

  it('tiempo para lectores de pantalla', () => {
    expect(clockLong(161000)).toBe('2 minutos 41 segundos');
    expect(clockLong(61000)).toBe('1 minuto 1 segundo');
    expect(clockLong(9000)).toBe('9 segundos');
  });
});
