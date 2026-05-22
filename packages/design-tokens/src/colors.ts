export const colors = {
  cocoa:      '#241712',
  cocoa2:     '#3A2620',
  cocoa3:     '#5A3C32',
  cream:      '#F4EBDD',
  cream2:     '#EADFCB',
  cream3:     '#DCCDB1',
  paper:      '#FBF6EC',
  terra:      '#C5532E',
  terraDeep:  '#9A3D1F',
  ochre:      '#D9923A',
  mustard:    '#E8B43A',
  sage:       '#5F7355',
  sage2:      '#3F4F38',
  ink:        '#1A1410',
  // semantic aliases — keep values in sync with their palette source above
  ok:         '#5F7355', // = sage
  warn:       '#D9923A', // = ochre
  bad:        '#B0411F',
} as const;

export type ColorToken = keyof typeof colors;
