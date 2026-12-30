// G82 paint names; the whole page is sprayed in the chosen one.
export const PAINTS = [
  { id: 'saopaulo', name: 'São Paulo Yellow', bg: '#e6da2a', car: '#e9dd22', ink: '#16170f', hot: '#c1121c', dock: '#16170f', lit: '#efe332' },
  { id: 'toronto', name: 'Toronto Red', bg: '#b3141d', car: '#c0101b', ink: '#fff6ee', hot: '#ffd9a8', dock: '#1b0b0c', lit: '#ff5a4d' },
  { id: 'isle', name: 'Isle of Man Green', bg: '#0f5540', car: '#0d6a4c', ink: '#eefaf0', hot: '#ffb199', dock: '#071a14', lit: '#5fe0a8' },
  { id: 'portimao', name: 'Portimao Blue', bg: '#145a9e', car: '#1163b4', ink: '#f2f8ff', hot: '#ffc9b8', dock: '#07182b', lit: '#6fc0ff' },
  { id: 'alpine', name: 'Alpine White', bg: '#eceeee', car: '#f6f7f7', ink: '#14181c', hot: '#c8102e', dock: '#14181c', lit: '#f4f7f8' },
  { id: 'sapphire', name: 'Black Sapphire', bg: '#1b1e23', car: '#23272e', ink: '#eef1f4', hot: '#ff8f80', dock: '#0b0d10', lit: '#dfe6ee' },
]
export const paintOf = (id) => PAINTS.find((p) => p.id === id)
