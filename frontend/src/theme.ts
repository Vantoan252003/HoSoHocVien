import { createTheme, type CSSVariablesResolver, type MantineColorsTuple } from '@mantine/core'

// Xanh rêu của bản cũ (#2f6b5a), dải màu đều từ nhạt tới đậm
const reu: MantineColorsTuple = ['#ecf7f3', '#d5ede4', '#a9d9c6', '#7cc4a8', '#56b08e', '#3d9a7a', '#2f7d64', '#276a55', '#1e5746', '#134236']

// Nền tối dịu (xám ánh xanh), không đen kịt
const dark: MantineColorsTuple = ['#dde3df', '#b9c3bd', '#919d96', '#6b7871', '#4e5a54', '#3a4540', '#2c3631', '#232c28', '#1c2421', '#161d1a']

export const theme = createTheme({
  primaryColor: 'reu',
  primaryShade: { light: 6, dark: 4 },
  colors: { reu, dark },
  fontFamily: '"Be Vietnam Pro", system-ui, -apple-system, "Segoe UI", sans-serif',
  headings: { fontFamily: '"Be Vietnam Pro", system-ui, sans-serif', fontWeight: '650' },
  defaultRadius: 'md',
  shadows: {
    xs: '0 1px 2px rgba(20, 50, 38, 0.05)',
    sm: '0 1px 2px rgba(20, 50, 38, 0.04), 0 4px 14px rgba(20, 50, 38, 0.05)',
    md: '0 2px 6px rgba(20, 50, 38, 0.05), 0 10px 28px rgba(20, 50, 38, 0.08)',
    lg: '0 4px 12px rgba(20, 50, 38, 0.06), 0 20px 48px rgba(20, 50, 38, 0.12)',
    xl: '0 8px 20px rgba(20, 50, 38, 0.08), 0 32px 64px rgba(20, 50, 38, 0.16)',
  },
  components: {
    Card: { defaultProps: { withBorder: true, radius: 'lg', padding: 'lg', shadow: 'sm' } },
    Badge: { defaultProps: { variant: 'light', radius: 'sm' } },
    Button: { defaultProps: { radius: 'md' } },
    Modal: { defaultProps: { centered: true, radius: 'lg', shadow: 'xl', overlayProps: { blur: 3, backgroundOpacity: 0.35 } } },
    Menu: { defaultProps: { radius: 'md', shadow: 'lg' } },
    Popover: { defaultProps: { radius: 'md', shadow: 'lg' } },
  },
})

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    '--mantine-color-body': '#ffffff',
    '--mantine-color-default-border': '#e2e9e5',
    '--mantine-color-dimmed': '#6b7a72',
  },
  dark: {
    '--mantine-color-default-border': '#34403a',
  },
})
