import { createTheme, type MantineColorsTuple } from '@mantine/core'

// Màu xanh rêu của bản cũ (#2f6b5a)
const reu: MantineColorsTuple = ['#eaf5f1', '#d6e9e2', '#acd3c4', '#7fbca5', '#5aa88b', '#43997a', '#2f6b5a', '#2a7d63', '#1f6450', '#0f4d3c']

export const theme = createTheme({
  primaryColor: 'reu',
  primaryShade: { light: 6, dark: 4 },
  colors: { reu },
  fontFamily: '"Be Vietnam Pro", system-ui, -apple-system, "Segoe UI", sans-serif',
  headings: { fontFamily: '"Be Vietnam Pro", system-ui, sans-serif', fontWeight: '650' },
  defaultRadius: 'md',
  components: {
    Card: { defaultProps: { withBorder: true, radius: 'lg', padding: 'lg' } },
    Badge: { defaultProps: { variant: 'light', radius: 'sm' } },
    Button: { defaultProps: { radius: 'md' } },
    Modal: { defaultProps: { centered: true, radius: 'lg', overlayProps: { blur: 2 } } },
  },
})
