import { Platform } from 'react-native';

export const eventFieldFontSize = 12;
export const eventFieldWebFont = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
export const eventFieldTypography = {
  fontSize: eventFieldFontSize,
  ...(Platform.OS === 'web' ? { fontFamily: eventFieldWebFont } : {}),
};
