/** Paleta "Tocador" (la misma que la APK). En CSS están como variables en src/index.css. */
export const Colors = {
  text: '#2A1A21',
  textSecondary: '#8A7179',
  /** Fondo de las pantallas. */
  background: '#FCF6F7',
  /** Tarjetas, filas y campos sobre el fondo. */
  backgroundElement: '#FFFFFF',
  backgroundSelected: '#F5E1E8',
  border: '#EEDDE3',
  primary: '#9E2B5B',
  onPrimary: '#FFFFFF',
  primarySoft: '#F5E1E8',
  danger: '#B3261E',
  vigente: '#4F7A5A',
  caducaPronto: '#B86E14',
  caducaProntoSoft: '#FBEAD6',
  caducado: '#B3261E',
  caducadoSoft: '#F8DCDA',
  neutro: '#A8949B',
} as const;

export type ThemeColor = keyof typeof Colors;
