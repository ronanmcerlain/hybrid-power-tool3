// Source: carried over from hybrid-power-tool v2.1 (App.jsx, commit 566e549).
// Representative 24-h profiles (kW), illustrative only.
export const LOAD_PATTERNS = {
  flat:       { label: 'Flat 500kW',       data: Array(24).fill(500) },
  commercial: { label: 'Commercial',        data: [200,200,200,200,200,250,400,600,700,750,800,800,750,800,800,750,700,600,500,400,350,300,250,200] },
  industrial: { label: 'Industrial 24/7',   data: [400,400,400,400,400,500,700,900,950,1000,1000,1000,950,1000,1000,950,900,700,500,450,400,400,400,400] },
  mining:     { label: 'Mining Camp',       data: [300,250,250,250,250,300,500,700,650,600,600,600,600,650,650,600,550,500,600,700,650,500,400,350] },
  processing: { label: 'Processing Plant',  data: [800,800,800,800,800,850,1000,1200,1200,1200,1200,1200,1200,1200,1200,1200,1000,900,850,800,800,800,800,800] },
  resort:     { label: 'Remote Resort',     data: [150,120,100,100,100,120,200,350,400,350,300,300,350,350,300,300,350,400,500,550,500,400,300,200] },
  telecoms:   { label: 'Telecoms Tower',    data: Array(24).fill(50) },
};
