/** Внутреннее «пиксельное» разрешение игры. */
export const W = 320;
export const H = 180;
/** Во сколько раз реальный холст больше. Текст рисуется в реальных пикселях — поэтому он чёткий. */
export const FRAME_WIDTH = 1672;
export const FRAME_HEIGHT = 941;
export const ZOOM = FRAME_WIDTH / W;

export const FONT_FAMILY = '"Cairopixel", "Courier New", monospace';
/**
 * Поправка размера шрифта. Если Cairopixel выглядит слишком крупным или мелким,
 * поменяйте это число (1 = как задумано).
 */
export const FONT_SCALE = 1;

/** Скорость печати текста, мс на букву. */
export const TYPE_SPEED = 28;
