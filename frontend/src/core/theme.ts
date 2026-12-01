import { createTheme, type CSSVariablesResolver, type MantineColorsTuple } from '@mantine/core'

// Xanh rêu của bản gốc: --accent sáng #2f6b5a (bậc 6), tối #7cc2aa (bậc 3)
const reu: MantineColorsTuple = ['#eaf5f1', '#d6e9e2', '#acd3c4', '#7cc2aa', '#5aa88b', '#43997a', '#2f6b5a', '#2a5f50', '#1f5044', '#0f3d31']

// Màu, phông, cỡ chữ lấy từ bản gốc (styles/goc.css). Các thành phần Mantine còn dùng cũng đọc chung bộ màu đó.
export const theme = createTheme({
  primaryColor: 'reu',
  primaryShade: { light: 6, dark: 3 },
  colors: { reu },
  fontFamily: 'var(--font)',
  headings: { fontFamily: 'var(--font)', fontWeight: '600' },
  radius: { xs: '6px', sm: '8px', md: '9px', lg: '12px', xl: '16px' },
  defaultRadius: 'md',
  components: {
    Card: { defaultProps: { withBorder: true, radius: 'lg', padding: 14 } },
    Badge: { defaultProps: { variant: 'light', radius: 'sm' } },
    Button: { defaultProps: { radius: 'md' } },
    Modal: { defaultProps: { centered: true, radius: 'lg', overlayProps: { color: 'var(--overlay)', backgroundOpacity: 1 } } },
  },
})

// Các biến Mantine trỏ về biến của bản gốc. Biến gốc tự đổi theo chế độ sáng/tối của máy (giống bản gốc).
const tokens = {
  '--mantine-color-body': 'var(--surface)',
  '--mantine-color-text': 'var(--fg)',
  '--mantine-color-dimmed': 'var(--fg-3)',
  '--mantine-color-default': 'var(--surface)',
  '--mantine-color-default-hover': 'var(--sunk)',
  '--mantine-color-default-color': 'var(--fg)',
  '--mantine-color-default-border': 'var(--line)',
  '--mantine-color-placeholder': 'var(--fg-3)',
  '--mantine-color-anchor': 'var(--accent)',
}

export const cssVariablesResolver: CSSVariablesResolver = () => ({ variables: {}, light: tokens, dark: tokens })
