/** Zonas do tênis, na mesma ordem dos valores gravados em public/img/zones.png */
export const ZONES = ['Sola', 'Biqueira', 'Malha', 'Onda lateral', 'Faixa superior', 'Faixa do meio', 'Faixa inferior', 'Cadarço e língua', 'Swoosh', 'Cápsulas de ar'] as const

/** Uma cor por zona; null mantém a cor original da foto. */
export type Palette = (string | null)[]
export type Category = 'men' | 'women' | 'kids'

export interface Product { id: string; name: string; color: string; price: number; palette: Palette; categories: Category[] }

const all: Category[] = ['men', 'women', 'kids']
export const ORIGINAL: Palette = Array(10).fill(null)

export const PRODUCTS: Product[] = [
  { id: 'neon', name: 'Nike Air Max 95', color: 'Preto / Verde elétrico', price: 889.99, categories: all, palette: ORIGINAL },
  { id: 'multi', name: 'Nike Air Max 95', color: 'Multicolorido', price: 889.99, categories: all,
    palette: ['#f1f1ef', '#7db3bf', '#1b1a1c', '#c11a34', '#86bccb', '#ecd048', '#47287c', '#242226', '#d42c9a', '#a3213a'] },
  { id: 'triple', name: 'Nike Air Max 95', color: 'Preto total', price: 889.99, categories: ['men', 'women'],
    palette: ['#1b1b1e', '#1d1d20', '#2a2a2e', '#242428', '#1f1f22', '#1b1b1e', '#1d1d20', '#1f1f22', '#3d3d43', '#8d8c96'] },
  { id: 'wolf', name: 'Nike Air Max 95', color: 'Cinza lobo / Laranja', price: 889.99, categories: all,
    palette: ['#a6a8ab', '#abadb0', '#c9cbcd', '#b9bbbe', '#35393b', '#b2b4b7', '#a9abae', '#c3c4c6', '#f49b1b', '#4a4c50'] },
  { id: 'anthracite', name: 'Nike Air Max 95', color: 'Preto / Antracite', price: 889.99, categories: ['men'],
    palette: ['#1b1b1e', '#55565c', '#77787f', '#6b6c73', '#4a4b51', '#5c5d64', '#505157', '#1f1f22', '#b4b5bb', '#8d8c96'] },
]

/** Cores do par original, usadas onde a paleta é null. */
export const BASE = ['#17171b', '#3a352d', '#efefec', '#d0cdc0', '#121216', '#1b1b20', '#17171b', '#19191c', '#7ddc2c', '#4a9318']

export const SIZES: Record<Category, string[]> = {
  men: ['40', '41', '42', '42,5', '43', '44', '45', '46'],
  women: ['36', '36,5', '37,5', '38', '39', '40', '41'],
  kids: ['28', '29,5', '31', '32', '33,5', '35'],
}

export const SWATCHES: [string, string][] = [
  ['Preto', '#1b1b1e'], ['Antracite', '#46464c'], ['Cinza', '#a9abae'], ['Branco', '#f1f1ef'], ['Areia', '#cfc6a8'], ['Marrom', '#6b4a33'],
  ['Vermelho', '#c11a34'], ['Laranja', '#f47b1b'], ['Amarelo', '#ecd048'], ['Verde', '#5fae3c'], ['Azul-petróleo claro', '#7db3bf'], ['Azul royal', '#2453b8'], ['Roxo', '#47287c'], ['Rosa', '#e05a9c'],
]

export const productById = (id: string) => PRODUCTS.find(p => p.id === id)
export const money = (n: number) => `RON ${n.toFixed(2).replace('.', ',')}`
