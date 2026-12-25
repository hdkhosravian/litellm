// Keep native Date formatting on the same calendar as the dashboard's i18next formatters.
export function dateLocale(language?: string): string | undefined {
  if (!language || !/^fa(?:-|$)/i.test(language)) return language;
  return new Intl.Locale(language, { calendar: "gregory" }).toString();
}
